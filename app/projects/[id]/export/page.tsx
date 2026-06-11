import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildSlideViewModel, fileUrl } from "@/lib/slides";
import FunnelStepForm from "@/components/FunnelStepForm";
import StepNav from "@/components/StepNav";

export default async function ExportStepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      assets: true,
      slides: { orderBy: { position: "asc" } },
    },
  });
  if (!project) notFound();
  if (project.slides.length === 0) redirect(`/projects/${id}/analysis`);

  const photos = project.assets.filter((a) => a.kind === "product_photo");
  const productPhoto = photos.find((a) => a.isMain) ?? photos[0];
  const productImageUrl = productPhoto ? fileUrl(productPhoto.filePath) : null;

  const assetById = new Map(project.assets.map((a) => [a.id, a]));
  const customImageUrls: Record<string, string | null> = {};
  for (const slide of project.slides) {
    const asset = slide.customAssetId ? assetById.get(slide.customAssetId) : null;
    customImageUrls[slide.role] = asset ? fileUrl(asset.filePath) : null;
  }

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-12">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
            ШАГ 4 / 4 — РЕНДЕР И ЭКСПОРТ
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">{project.name}</h1>
        </div>
        <Link href="/" className="font-mono text-xs text-mute hover:text-ink">
          ← К проектам
        </Link>
      </div>

      <StepNav projectId={project.id} currentStep={4} projectStatus={project.status} />

      <FunnelStepForm
        projectId={project.id}
        projectName={project.name}
        initialSlides={project.slides.map(buildSlideViewModel)}
        productImageUrl={productImageUrl}
        customImageUrls={customImageUrls}
        mode="export"
        nextStep={{
          href: `/projects/${project.id}/texts`,
          label: "Тексты Авито →",
          status: "texts",
        }}
      />
    </div>
  );
}
