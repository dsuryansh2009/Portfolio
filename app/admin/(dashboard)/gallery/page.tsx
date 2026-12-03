import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getFolders } from "@/app/actions/gallery";
import GalleryAdmin from "@/components/gallery/gallery-admin";

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  await requireAdminOrRedirect();
  const folders = await getFolders();

  return (
    <div className="relative h-full min-h-[600px]">
      <GalleryAdmin folders={folders} />
    </div>
  );
}
