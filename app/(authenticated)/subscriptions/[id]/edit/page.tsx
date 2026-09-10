import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { EditSubscriptionForm } from "./components/EditSubscriptionForm";

interface PageProps {
  params: { id: string };
}

export default async function EditSubscriptionPage({ params }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");

  const subscription = await prisma.subscription.findUnique({
    where: {
      id: params.id,
      userId: session.userId,
    },
    include: {
      recipients: true,
    },
  });

  if (!subscription) notFound();

  return (
    <div className="w-full">
      <EditSubscriptionForm subscription={subscription} />
    </div>
  );
}
