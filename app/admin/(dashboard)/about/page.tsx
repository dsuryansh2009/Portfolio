import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getAbout } from "@/app/actions/about";
import AboutClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminAboutPage() {
  await requireAdminOrRedirect();
  const data = await getAbout();
  return <AboutClient initialData={data} />;
}
