import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { validateLightningAddress, isValidNostrWalletConnectUrl } from "@/lib/validation";
import { isValidCronExpression, parseSleepDuration } from "@/lib/utils";
import { encrypt } from "@/lib/encryption";
import { inngest } from "@/inngest/client";
import sanitizeHtml from "sanitize-html";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const body = await request.json();
    const { recipients, nwcUrl, schedule, name, message, walletId: customWalletId } = body;

    let selectedWalletId: string | null = customWalletId || null;
    let encryptedNwcUrl: string | null = null;

    if (nwcUrl) {
      if (!isValidNostrWalletConnectUrl(nwcUrl)) {
        return new NextResponse("Invalid Nostr Wallet Connect URL", { status: 400 });
      }
      encryptedNwcUrl = encrypt(nwcUrl);
    } else if (!selectedWalletId) {
      // Auto-assign default wallet if nwcUrl is not provided
      const defaultWallet = await prisma.wallet.findFirst({
        where: { userId: session.userId, isDefault: true },
      }) || await prisma.wallet.findFirst({
        where: { userId: session.userId },
      });

      if (defaultWallet) {
        selectedWalletId = defaultWallet.id;
      } else {
        return new NextResponse("No payment wallet configured. Please add a wallet in Settings.", { status: 400 });
      }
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
        return new NextResponse(`Invalid recipient: ${ errorMessage }`, { status: 400 });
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

    const subscription = await prisma.subscription.create({
      data: {
        userId: session.userId,
        name,
        message: paymentMessage,
        nostrWalletConnectUrl: encryptedNwcUrl,
        walletId: selectedWalletId,
        cronExpression,
        sleepDuration,
        isActive: false,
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

    try {
      await inngest.send({ name: "zap.created", data: { subscriptionId: subscription.id } });
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { isActive: true },
      });
    } catch (inngestError) {
      console.error("Inngest event failed:", inngestError);
      // Clean up the orphaned subscription
      await prisma.subscription.delete({
        where: { id: subscription.id },
      }).catch(() => { }); // Best-effort cleanup
      return new NextResponse(
        "Subscription created but failed to schedule payments. Please try again.",
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, id: subscription.id });
  } catch (error) {
    console.error("Create subscription error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
