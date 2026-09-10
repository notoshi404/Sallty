import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function DELETE(
     request: Request,
     { params }: { params: { id: string } }
) {
     try {
          const session = await getSession();
          if (!session) return new NextResponse("Unauthorized", { status: 401 });

          const wallet = await prisma.wallet.findUnique({
               where: { id: params.id, userId: session.userId },
          });

          if (!wallet) return new NextResponse("Wallet not found", { status: 404 });

          await prisma.wallet.delete({
               where: { id: params.id },
          });

          return NextResponse.json({ success: true });
     } catch (error) {
          console.error("Delete wallet error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}

export async function PUT(
     request: Request,
     { params }: { params: { id: string } }
) {
     try {
          const session = await getSession();
          if (!session) return new NextResponse("Unauthorized", { status: 401 });

          const body = await request.json();
          const { isDefault } = body;

          const wallet = await prisma.wallet.findUnique({
               where: { id: params.id, userId: session.userId },
          });

          if (!wallet) return new NextResponse("Wallet not found", { status: 404 });

          if (isDefault) {
               await prisma.wallet.updateMany({
                    where: { userId: session.userId, isDefault: true },
                    data: { isDefault: false },
               });
          }

          const updated = await prisma.wallet.update({
               where: { id: params.id },
               data: {
                    isDefault: !!isDefault,
               },
               select: {
                    id: true,
                    name: true,
                    provider: true,
                    isDefault: true,
               },
          });

          return NextResponse.json(updated);
     } catch (error) {
          console.error("Update wallet error:", error);
          return new NextResponse("Internal Server Error", { status: 500 });
     }
}
