import { PALETTE } from "../palette";
import { drawBackgroundImage, drawSimpleIcon, wrap } from "../helpers";
import type { RenderContext, SlideData } from "../types";

/** Slide 5 — image on the left, trust/comparison panel on the right. */
export function drawTrustComparison(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: SlideData,
  rc: RenderContext
) {
  const accent = slide.design.accentColor;
  const image = rc.customImage ?? rc.productImage;
  drawBackgroundImage(ctx, W, H, image);

  const panelW = 460;
  ctx.fillStyle = "rgba(14,15,17,0.88)";
  ctx.fillRect(W - panelW, 0, panelW, H);
  ctx.fillStyle = accent;
  ctx.fillRect(W - panelW, 0, 6, H);

  const panelX = W - panelW + 48;
  const panelMaxW = panelW - 88;

  let y = wrap(ctx, slide.title, panelX, 100, panelMaxW, 56, '700 48px Oswald', PALETTE.ink);

  if (slide.subtitle) {
    y = wrap(ctx, slide.subtitle, panelX, y - 14, panelMaxW, 28, '400 22px "IBM Plex Mono"', PALETTE.mute);
  }

  y += 18;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.moveTo(panelX, y);
  ctx.lineTo(W - 48, y);
  ctx.stroke();
  y += 46;

  const bullets = (slide.design.bullets ?? []).filter(Boolean).slice(0, 5);
  const icon = slide.design.iconHint && slide.design.iconHint !== "none" ? slide.design.iconHint : "shield";

  for (const bullet of bullets) {
    drawSimpleIcon(ctx, icon, panelX, y - 26, 30, accent);
    const nextY = wrap(ctx, bullet, panelX + 46, y, panelMaxW - 46, 32, '500 26px Oswald', PALETTE.ink);
    y = nextY + 14;
  }
}
