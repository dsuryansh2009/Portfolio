import { signOut } from "@/lib/auth";
import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminOrRedirect();

  let pendingScribblesCount = 0;
  try {
    pendingScribblesCount = await prisma.scribble.count({
      where: { approved: false },
    });
  } catch {
    pendingScribblesCount = 0;
  }

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <AdminShell
      user={{
        name: session.user?.name,
        email: session.user?.email,
        image: session.user?.image,
      }}
      pendingScribblesCount={pendingScribblesCount}
      signOutAction={handleSignOut}
    >
      {children}
    </AdminShell>
  );
}
