import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ProjectList from "@/components/ProjectList";

export default async function DashboardPage() {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
            INFO_GRAPH
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">Проекты</h1>
        </div>
        <Link
          href="/projects/new"
          className="rounded-md bg-[var(--color-accent-orange)] px-4 py-2.5 font-display text-sm font-semibold uppercase tracking-wide text-base"
        >
          Новый проект
        </Link>
      </div>
      <ProjectList
        projects={projects.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          status: p.status,
          updatedAt: p.updatedAt.toISOString(),
        }))}
      />
    </div>
  );
}
