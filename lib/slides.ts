import { parseJsonField } from "@/lib/json";
import type { SlideDesign, SlideRole } from "@/lib/canvas/types";
import type { SlideDto } from "@/components/FunnelStepForm";

/** Maps a FunnelSlide DB row to the client-side slide view model. */
export function buildSlideViewModel(slide: {
  id: string;
  role: string;
  position: number;
  title: string;
  subtitle: string;
  designJson: string;
  customAssetId: string | null;
}): SlideDto {
  return {
    id: slide.id,
    role: slide.role as SlideRole,
    position: slide.position,
    title: slide.title,
    subtitle: slide.subtitle,
    design: parseJsonField<SlideDesign>(slide.designJson, { accentColor: "#F97316" }),
    customAssetId: slide.customAssetId,
  };
}

/** Public URL for an uploaded asset path (uploads/... → /api/files/...). */
export function fileUrl(filePath: string): string {
  return "/api/files/" + filePath.replace(/^uploads\//, "");
}
