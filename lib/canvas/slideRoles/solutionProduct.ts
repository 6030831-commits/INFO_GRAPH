import { PALETTE } from "../palette";
import { drawBackgroundImage, drawBadge, scrim, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 3 — product photo with the value proposition and an optional price badge. */
export function drawSolutionProduct(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  rc: RenderContext
) {
  const accent = slide.design.accentColor;
  const image = rc.customImage ?? rc.productImage;
  drawBackgroundImage(ctx, W, H, image);
  scrim(ctx, W, H, 0.5);

  if (slide.design.badgeText) {
    drawBadge(ctx, slide.design.badgeText.toUpperCase(), 56, 48, {
      font: '500 22px "IBM Plex Mono"',
      bg: "rgba(0,0,0,0.45)",
      color: PALETTE.ink,
      height: 48,
      paddingX: 20,
    });
  }

  if (slide.design.priceText) {
    drawBadge(ctx, slide.design.priceText, W - 56, 48, {
      font: '600 38px Oswald',
      bg: accent,
      color: PALETTE.base,
      align: "right",
    });
  }

  ctx.fillStyle = accent;
  ctx.fillRect(56, H - 200, 8, 60);

  let y = wrap(ctx, slide.title, 84, H - 148, W - 160, 70, '700 64px Oswald', PALETTE.ink);

  if (slide.subtitle) {
    wrap(ctx, slide.subtitle, 84, y - 24, W - 160, 34, '400 24px "IBM Plex Mono"', PALETTE.mute);
  }
}
