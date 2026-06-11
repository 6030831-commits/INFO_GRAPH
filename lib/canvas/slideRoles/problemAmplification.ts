import { PALETTE } from "../palette";
import { drawBackgroundImage, drawSimpleIcon, scrim, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 2 — darker scrim, amplifies the pain with a short list of consequences. */
export function drawProblemAmplification(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  rc: RenderContext
) {
  const accent = slide.design.accentColor;
  const image = rc.customImage ?? rc.productImage;
  drawBackgroundImage(ctx, W, H, image);
  ctx.fillStyle = "rgba(14,15,17,0.5)";
  ctx.fillRect(0, 0, W, H);
  scrim(ctx, W, H, 0.28);

  ctx.fillStyle = accent;
  ctx.fillRect(56, H - 360, 8, 64);

  let y = wrap(ctx, slide.title, 84, H - 308, W - 160, 70, '700 64px Oswald', PALETTE.ink);

  if (slide.subtitle) {
    y = wrap(ctx, slide.subtitle, 84, y - 24, W - 160, 34, '400 24px "IBM Plex Mono"', PALETTE.mute);
  }

  const bullets = (slide.design.bullets ?? []).filter(Boolean).slice(0, 4);
  const icon = slide.design.iconHint && slide.design.iconHint !== "none" ? slide.design.iconHint : "warning";
  let rowY = y + 30;
  for (const bullet of bullets) {
    drawSimpleIcon(ctx, icon, 84, rowY - 28, 30, accent);
    wrap(ctx, bullet, 130, rowY, W - 240, 36, '500 28px Oswald', PALETTE.ink);
    rowY += 56;
  }
}
