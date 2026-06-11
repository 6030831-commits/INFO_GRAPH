import { PALETTE } from "./palette";
import type { IconHint } from "./types";

/** Rounded-rect path (caller fills/strokes). */
export function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Word-wrapped text. Returns the y position after the last line. */
export function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "left"
): number {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const words = String(text).split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = candidate;
    }
  }
  ctx.fillText(line, x, yy);
  ctx.textAlign = "left";
  return yy + lineHeight;
}

/** Dark gradient overlay from `from` (fraction of height) to the bottom. */
export function scrim(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  from = 0.35,
  rgb = "14,15,17"
) {
  const g = ctx.createLinearGradient(0, H * from, 0, H);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.55, `rgba(${rgb},0.72)`);
  g.addColorStop(1, `rgba(${rgb},0.94)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, H * from, W, H * (1 - from));
}

/** Small accent square used to mark list items / headers. */
export function tick(ctx: CanvasRenderingContext2D, x: number, y: number, accent: string, size = 16) {
  ctx.fillStyle = accent;
  rr(ctx, x, y - size + 2, size, size, 3);
  ctx.fill();
}

/** "N / total" marking in the top-right corner. */
export function drawSlideNumber(ctx: CanvasRenderingContext2D, W: number, position: number, total = 6) {
  ctx.font = '500 22px "IBM Plex Mono"';
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.textAlign = "left";
  ctx.fillText(`${position} / ${total}`, W - 110, 70);
}

/** Corner registration marks (drafting-style frame). */
export function drawRegistrationCorners(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 2;
  const m = 24;
  const s = 26;
  const corners: [number, number, number, number][] = [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * s);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * s, y);
    ctx.stroke();
  }
}

type BadgeOptions = {
  font?: string;
  bg?: string;
  color?: string;
  align?: "left" | "right";
  paddingX?: number;
  height?: number;
};

/** Rounded pill with text, used for price/brand/eyebrow badges. Returns its width. */
export function drawBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: BadgeOptions = {}
): number {
  const font = options.font ?? '600 38px Oswald';
  const bg = options.bg ?? PALETTE.ink;
  const color = options.color ?? PALETTE.base;
  const paddingX = options.paddingX ?? 28;
  const height = options.height ?? 70;
  const align = options.align ?? "left";

  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const boxW = tw + paddingX * 2;
  const boxX = align === "right" ? x - boxW : x;

  rr(ctx, boxX, y, boxW, height, 8);
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, boxX + paddingX, y + height / 2 + 1);
  ctx.textBaseline = "alphabetic";

  return boxW;
}

/** Cover-fit background image, or a placeholder if none provided. */
export function drawBackgroundImage(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  image?: HTMLImageElement | null
) {
  ctx.fillStyle = "#0E0F11";
  ctx.fillRect(0, 0, W, H);

  if (image && image.width && image.height) {
    const ir = image.width / image.height;
    const cr = W / H;
    let dw: number, dh: number, dx: number, dy: number;
    if (ir > cr) {
      dh = H;
      dw = H * ir;
      dx = (W - dw) / 2;
      dy = 0;
    } else {
      dw = W;
      dh = W / ir;
      dx = 0;
      dy = (H - dh) / 2;
    }
    ctx.drawImage(image, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = "#1A1C1E";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.mute;
    ctx.font = '400 26px "IBM Plex Mono"';
    ctx.textAlign = "center";
    ctx.fillText("Загрузите фото", W / 2, H / 2);
    ctx.textAlign = "left";
  }
}

/** Simple vector icons drawn in a `size`x`size` box anchored at (x, y) top-left. */
export function drawSimpleIcon(
  ctx: CanvasRenderingContext2D,
  icon: IconHint,
  x: number,
  y: number,
  size: number,
  color: string
) {
  if (icon === "none") return;

  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (icon) {
    case "check": {
      ctx.beginPath();
      ctx.moveTo(size * 0.18, size * 0.52);
      ctx.lineTo(size * 0.42, size * 0.76);
      ctx.lineTo(size * 0.84, size * 0.24);
      ctx.stroke();
      break;
    }
    case "shield": {
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.04);
      ctx.lineTo(size * 0.92, size * 0.2);
      ctx.lineTo(size * 0.92, size * 0.5);
      ctx.bezierCurveTo(size * 0.92, size * 0.78, size * 0.72, size * 0.94, size * 0.5, size * 0.98);
      ctx.bezierCurveTo(size * 0.28, size * 0.94, size * 0.08, size * 0.78, size * 0.08, size * 0.5);
      ctx.lineTo(size * 0.08, size * 0.2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size * 0.32, size * 0.5);
      ctx.lineTo(size * 0.46, size * 0.64);
      ctx.lineTo(size * 0.7, size * 0.36);
      ctx.stroke();
      break;
    }
    case "arrow": {
      ctx.beginPath();
      ctx.moveTo(size * 0.12, size * 0.5);
      ctx.lineTo(size * 0.78, size * 0.5);
      ctx.moveTo(size * 0.52, size * 0.24);
      ctx.lineTo(size * 0.88, size * 0.5);
      ctx.lineTo(size * 0.52, size * 0.76);
      ctx.stroke();
      break;
    }
    case "star": {
      const spikes = 5;
      const outerR = size * 0.5;
      const innerR = size * 0.22;
      const cx = size * 0.5;
      const cy = size * 0.52;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (Math.PI / spikes) * i - Math.PI / 2;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "warning": {
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.06);
      ctx.lineTo(size * 0.96, size * 0.92);
      ctx.lineTo(size * 0.04, size * 0.92);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.38);
      ctx.lineTo(size * 0.5, size * 0.66);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.8, size * 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "clock": {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.5);
      ctx.lineTo(size * 0.5, size * 0.26);
      ctx.moveTo(size * 0.5, size * 0.5);
      ctx.lineTo(size * 0.68, size * 0.6);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
