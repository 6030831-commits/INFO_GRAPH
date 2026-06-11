import { PALETTE } from "../palette";
import { drawSimpleIcon, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 4 — solid panel background, two-column benefit list. */
export function drawBenefits(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  _rc: RenderContext
) {
  const accent = slide.design.accentColor;

  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(56, 80, 8, 64);

  let y = wrap(ctx, slide.title, 84, 132, W - 140, 70, '700 64px Oswald', PALETTE.ink);

  if (slide.subtitle) {
    y = wrap(ctx, slide.subtitle, 84, y - 24, W - 140, 32, '400 24px "IBM Plex Mono"', PALETTE.mute);
  }

  const bullets = (slide.design.bullets ?? []).filter(Boolean).slice(0, 6);
  const icon = slide.design.iconHint && slide.design.iconHint !== "none" ? slide.design.iconHint : "check";
  const colX = [84, 624];
  const colWidth = 480;
  const startY = Math.max(y + 70, 380);
  const rowHeight = 96;

  bullets.forEach((bullet, i) => {
    const x = colX[i % 2];
    const row = startY + Math.floor(i / 2) * rowHeight;
    drawSimpleIcon(ctx, icon, x, row - 28, 32, accent);
    wrap(ctx, bullet, x + 48, row, colWidth - 48, 36, '500 28px Oswald', PALETTE.ink);
  });
}
