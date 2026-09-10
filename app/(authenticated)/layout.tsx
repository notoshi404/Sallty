import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Navbar } from "@/app/components/Navbar";
import { prisma } from "@/lib/prisma";

export default async function AuthenticatedLayout({
     children,
}: {
     children: React.ReactNode;
}) {
     const session = await getSession();
     if (!session) {
          redirect("/login");
     }

     const user = await prisma.user.findUnique({
          where: { id: session.userId },
     });

     return (
          <div className="min-h-screen flex flex-col">
               <Navbar user={user} pubkey={session.pubkey} />
               <main className="flex-1">
                    <div className="page-container fade-in">{children}</div>
               </main>
          </div>
     );
}
