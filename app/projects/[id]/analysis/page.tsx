import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseJsonField } from "@/lib/json";
import AnalysisStepForm, { SwotCompetitor } from "@/components/AnalysisStepForm";
import StepNav from "@/components/StepNav";

export default async function AnalysisStepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      analysisResult: true,
      thesisItems: { orderBy: { order: "asc" } },
    },
  });
  if (!project) notFound();
  if (!project.analysisResult) redirect(`/projects/${id}/input`);

  const analysis = project.analysisResult;
  const advantages = parseJsonField<string[]>(analysis.advantagesJson, []);
  const swot = parseJsonField<{ competitors: SwotCompetitor[] }>(analysis.swotJson, {
    competitors: [],
  });

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
            ШАГ 2 / 4 — АНАЛИЗ
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">{project.name}</h1>
        </div>
        <Link href="/" className="font-mono text-xs text-mute hover:text-ink">
          ← К проектам
        </Link>
      </div>

      <StepNav projectId={project.id} currentStep={2} projectStatus={project.status} />

      <AnalysisStepForm
        projectId={project.id}
        initialAdvantages={advantages}
        initialAudiencePortrait={analysis.audiencePortrait}
        initialSwot={swot}
        initialMermaidSource={analysis.mermaidSource}
        initialThesisItems={project.thesisItems.map((t) => ({
          id: t.id,
          text: t.text,
          source: t.source,
        }))}
      />
    </div>
  );
}
