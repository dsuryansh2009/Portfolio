import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getProjects } from "@/app/actions/project";
import ProjectsClient from "./client";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  await requireAdminOrRedirect();
  const projects = await getProjects();

  return <ProjectsClient initialProjects={projects} />;
}
