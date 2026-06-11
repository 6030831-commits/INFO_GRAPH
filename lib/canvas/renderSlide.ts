import { PALETTE } from "./palette";
import { drawBadge, drawRegistrationCorners, drawSlideNumber } from "./helpers";
import { drawHookPain } from "./slideRoles/hookPain";
import { drawProblemAmplification } from "./slideRoles/problemAmplification";
import { drawSolutionProduct } from "./slideRoles/solutionProduct";
import { drawBenefits } from "./slideRoles/benefits";
import { drawTrustComparison } from "./slideRoles/trustComparison";
import { drawCta } from "./slideRoles/cta";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type RenderContext, type SlideData } from "./types";

const ROLE_RENDERERS: Record<
  SlideData["role"],
  (ctx: CanvasRenderingContext2D, W: number, H: number, slide: SlideData, rc: RenderContext) => void
> = {
  hook_pain: drawHookPain,
  problem_amplification: drawProblemAmplification,
  solution_product: drawSolutionProduct,
  benefits: drawBenefits,
  trust_comparison: drawTrustComparison,
  cta: drawCta,
};

/** Renders a single funnel slide (1200x900) onto the given canvas. */
export function renderSlide(canvas: HTMLCanvasElement, slide: SlideData, rc: RenderContext = {}) {
  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0E0F11";
  ctx.fillRect(0, 0, W, H);

  const renderer = ROLE_RENDERERS[slide.role];
  renderer(ctx, W, H, slide, rc);

  drawSlideNumber(ctx, W, slide.position, rc.totalSlides ?? 6);

  if (rc.showBrand && rc.brand) {
    ctx.font = '500 24px "IBM Plex Mono"';
    const tw = ctx.measureText(rc.brand).width;
    drawBadge(ctx, rc.brand, W - tw - 40 - 72, H - 78, {
      font: '500 24px "IBM Plex Mono"',
      bg: "rgba(0,0,0,0.45)",
      color: PALETTE.ink,
      height: 50,
      paddingX: 20,
    });
  }

  drawRegistrationCorners(ctx, W, H);
}
