import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InputStepForm from "@/components/InputStepForm";
import StepNav from "@/components/StepNav";

export default async function InputStepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      assets: true,
      competitorSources: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!project) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
            ШАГ 1 / 4 — ВВОД ДАННЫХ
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">{project.name}</h1>
        </div>
        <Link href="/" className="font-mono text-xs text-mute hover:text-ink">
          ← К проектам
        </Link>
      </div>

      <StepNav projectId={project.id} currentStep={1} projectStatus={project.status} />

      <InputStepForm
        projectId={project.id}
        initialName={project.name}
        initialDescription={project.description ?? ""}
        initialContextText={project.contextText ?? ""}
        initialAssets={project.assets.map((a) => ({
          id: a.id,
          kind: a.kind,
          filePath: a.filePath,
          mimeType: a.mimeType,
          isMain: a.isMain,
        }))}
        initialSources={project.competitorSources.map((s) => ({
          id: s.id,
          type: s.type,
          value: s.value,
          status: s.status,
        }))}
      />
    </div>
  );
}
