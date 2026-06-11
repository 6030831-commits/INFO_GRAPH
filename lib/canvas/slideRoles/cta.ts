import { PALETTE } from "../palette";
import { drawBackgroundImage, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 6 — darkened full frame, large centered call to action. */
export function drawCta(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  rc: RenderContext
) {
  const accent = slide.design.accentColor;
  const image = rc.customImage ?? rc.productImage;
  drawBackgroundImage(ctx, W, H, image);
  ctx.fillStyle = "rgba(14,15,17,0.66)";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(W / 2 - 40, H / 2 - 150, 80, 8);

  let y = wrap(ctx, slide.title, W / 2, H / 2 - 60, 880, 76, '700 72px Oswald', PALETTE.ink, "center");

  if (slide.subtitle) {
    ctx.font = '400 28px "IBM Plex Mono"';
    ctx.fillStyle = PALETTE.mute;
    ctx.textAlign = "center";
    ctx.fillText(slide.subtitle.toUpperCase(), W / 2, y + 4);
    ctx.textAlign = "left";
    y += 60;
  }

  if (slide.design.priceText) {
    ctx.font = '600 40px Oswald';
    ctx.fillStyle = accent;
    ctx.textAlign = "center";
    ctx.fillText(slide.design.priceText, W / 2, y + 50);
    ctx.textAlign = "left";
  }
}
