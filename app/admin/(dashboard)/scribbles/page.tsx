import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getAllScribblesAction } from "@/app/actions/scribble";
import ScribblesClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminScribblesPage() {
  await requireAdminOrRedirect();
  const allScribbles = await getAllScribblesAction();
  return <ScribblesClient initialScribbles={allScribbles} />;
}
