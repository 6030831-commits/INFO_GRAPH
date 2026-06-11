import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const STATUS_STEP: Record<string, string> = {
  input: "input",
  analysis: "analysis",
  funnel: "funnel",
  export: "export",
  texts: "texts",
};

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id } });

  if (!project) {
    notFound();
  }

  redirect(`/projects/${id}/${STATUS_STEP[project.status] ?? "input"}`);
}
