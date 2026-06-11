import { PALETTE } from "../palette";
import { drawBackgroundImage, drawBadge, scrim, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 1 — full-bleed product photo, heavy bottom scrim, pain hook headline. */
export function drawHookPain(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  rc: RenderContext
) {
  const accent = slide.design.accentColor;
  const image = rc.customImage ?? rc.productImage;
  drawBackgroundImage(ctx, W, H, image);
  scrim(ctx, W, H, 0.42);

  if (slide.design.badgeText) {
    drawBadge(ctx, slide.design.badgeText.toUpperCase(), 56, 48, {
      font: '500 22px "IBM Plex Mono"',
      bg: "rgba(0,0,0,0.45)",
      color: PALETTE.ink,
      height: 48,
      paddingX: 20,
    });
  }

  ctx.fillStyle = accent;
  ctx.fillRect(56, H - 220, 8, 64);

  let y = wrap(ctx, slide.title, 84, H - 168, W - 160, 78, '700 76px Oswald', PALETTE.ink);

  if (slide.subtitle) {
    y = wrap(ctx, slide.subtitle, 84, y - 30, W - 160, 36, '400 26px "IBM Plex Mono"', PALETTE.mute);
  }

  if (slide.design.priceText) {
    drawBadge(ctx, slide.design.priceText, 84, y + 20, {
      font: '600 38px Oswald',
      bg: accent,
      color: PALETTE.base,
    });
  }
}
