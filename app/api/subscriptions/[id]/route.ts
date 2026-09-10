import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { inngest } from "@/inngest/client";
import { validateLightningAddress, isValidNostrWalletConnectUrl } from "@/lib/validation";
import { isValidCronExpression, parseSleepDuration } from "@/lib/utils";
import { encrypt } from "@/lib/encryption";
import sanitizeHtml from "sanitize-html";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) return new NextResponse("Unauthorized", { status: 401 });

    const body = await request.json();
    const { action } = body;

    const subscription = await prisma.subscription.findUnique({
      where: { id: params.id, userId: session.userId },
    });

    if (!subscription) return new NextResponse("Not Found", { status: 404 });

    if (action === "pause") {
      await prisma.subscription.update({
        where: { id: params.id },
        data: { isActive: false },
      });

      try {
        await inngest.send({
          name: "zap.cancel",
          data: { subscriptionId: params.id },
        });
      } catch (inngestError) {
        console.warn("Inngest cancel failed (non-critical):", inngestError);
      }
    } else if (action === "resume") {
      await prisma.subscription.update({
        where: { id: params.id },
        data: { isActive: true, retryCount: 0 },
      });

      try {
        await inngest.send({
          name: "zap.process",
          data: { subscriptionId: params.id },
        });
      } catch (inngestError) {
        console.warn("Inngest resume failed (non-critical):", inngestError);
      }
    } else {
      return new NextResponse("Invalid action", { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update error:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const subscription = await prisma.subscription.findUnique({
      where: { id: params.id, userId: session.userId },
      include: { recipients: true },
    });

    if (!subscription) {
      return new NextResponse("Subscription not found", { status: 404 });
    }

    const body = await request.json();
    const { recipients, nwcUrl, schedule, name, message } = body;

    if (nwcUrl && !isValidNostrWalletConnectUrl(nwcUrl)) {
      return new NextResponse("Invalid Nostr Wallet Connect URL", { status: 400 });
    }

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return new NextResponse("At least one recipient is required", { status: 400 });
    }

    for (const r of recipients) {
      if (!r.lightningAddress || !r.amount) {
        return new NextResponse("Invalid recipient data: missing address or amount", { status: 400 });
      }

      const amount = Number.parseInt(String(r.amount), 10);
      if (Number.isNaN(amount) || amount <= 0) {
        return new NextResponse("Amount must be a positive number", { status: 400 });
      }

      const { errorMessage } = await validateLightningAddress(r.lightningAddress, amount);
      if (errorMessage) {
        return new NextResponse(`Invalid recipient: ${errorMessage}`, { status: 400 });
      }
    }

    if (!schedule || typeof schedule !== "object") {
      return new NextResponse("Missing schedule", { status: 400 });
    }

    let cronExpression: string | null = null;
    let sleepDuration: string | null = null;
    let paymentMessage: string | null = null;

    if (schedule.type === "cron") {
      if (!isValidCronExpression(schedule.value)) {
        return new NextResponse("Invalid cron expression", { status: 400 });
      }
      cronExpression = schedule.value;
    } else {
      if (!schedule.value || typeof schedule.value !== "string") {
        return new NextResponse("Invalid interval duration", { status: 400 });
      }
      const parsedDuration = parseSleepDuration(schedule.value);
      if (parsedDuration === null) {
        return new NextResponse("Invalid interval duration", { status: 400 });
      }
      sleepDuration = schedule.value;
    }

    if (typeof message === "string") {
      const cleanedMessage = sanitizeHtml(message, { allowedTags: [] }).trim();
      if (cleanedMessage.length > 200) {
        return new NextResponse("Message is too long (max 200 characters)", { status: 400 });
      }
      paymentMessage = cleanedMessage || null;
    }

    // Perform database update in transaction
    await prisma.$transaction(async (tx) => {
      // Delete old recipients
      await tx.recipient.deleteMany({
        where: { subscriptionId: params.id },
      });

      // Update subscription and create new recipients
      await tx.subscription.update({
        where: { id: params.id },
        data: {
          name: name || undefined,
          message: paymentMessage,
          cronExpression,
          sleepDuration,
          ...(nwcUrl ? { nostrWalletConnectUrl: encrypt(nwcUrl) } : {}),
          recipients: {
            create: recipients.map((r: any, index: number) => ({
              lightningAddress: r.lightningAddress,
              amount: Number.parseInt(String(r.amount), 10),
              currency: r.currency || "SATS",
              label: r.label,
              order: index,
            })),
          },
        },
      });
    });

    // Reschedule in Inngest if active
    if (subscription.isActive) {
      try {
        await inngest.send({ name: "zap.cancel", data: { subscriptionId: params.id } });
        await inngest.send({ name: "zap.created", data: { subscriptionId: params.id } });
      } catch (inngestError) {
        console.warn("Inngest reschedule error:", inngestError);
      }
    }

    return NextResponse.json({ success: true, id: params.id });
  } catch (error) {
    console.error("PUT subscription error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) return new NextResponse("Unauthorized", { status: 401 });

    const subscription = await prisma.subscription.findUnique({
      where: { id: params.id, userId: session.userId },
    });

    if (!subscription) return new NextResponse("Not Found", { status: 404 });

    await prisma.subscription.delete({
      where: { id: params.id },
    });

    try {
      await inngest.send({
        name: "zap.cancel",
        data: { subscriptionId: params.id },
      });
    } catch (inngestError) {
      console.warn("Inngest delete cancel failed (non-critical):", inngestError);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete error:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
