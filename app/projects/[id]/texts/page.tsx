import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseJsonField } from "@/lib/json";
import AdTextStepForm from "@/components/AdTextStepForm";
import StepNav from "@/components/StepNav";

export default async function TextsStepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      analysisResult: true,
      adTexts: { orderBy: { variant: "asc" } },
    },
  });
  if (!project) notFound();
  if (!project.analysisResult) redirect(`/projects/${id}/input`);

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
            ШАГ 5 / 5 — ТЕКСТЫ АВИТО
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">{project.name}</h1>
        </div>
        <Link href="/" className="font-mono text-xs text-mute hover:text-ink">
          ← К проектам
        </Link>
      </div>

      <StepNav projectId={project.id} currentStep={5} projectStatus={project.status} />

      <AdTextStepForm
        projectId={project.id}
        initialKeywordsText={project.keywordsText ?? ""}
        initialAdTexts={project.adTexts.map((t) => ({
          id: t.id,
          variant: t.variant,
          formula: t.formula,
          title: t.title,
          description: t.description,
          keywords: parseJsonField<string[]>(t.keywordsJson, []),
        }))}
      />
    </div>
  );
}
