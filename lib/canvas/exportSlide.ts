import { renderSlide } from "./renderSlide";
import { loadCanvasFonts } from "./fonts";
import type { RenderContext, SlideData } from "./types";

/** Loads an image for canvas drawing; resolves null on failure. */
export function loadImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Triggers a browser download of the canvas content as PNG. */
export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Не удалось сформировать PNG"));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      resolve();
    }, "image/png");
  });
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_") || "slide";
}

/** Renders one slide on an offscreen canvas and downloads it. */
export async function exportSingleSlide(
  slide: SlideData,
  rc: RenderContext,
  baseName: string
): Promise<void> {
  await loadCanvasFonts();
  const canvas = document.createElement("canvas");
  renderSlide(canvas, slide, rc);
  await downloadCanvas(canvas, `${sanitizeFilename(baseName)}_${slide.position}.png`);
}

/**
 * Exports all slides sequentially with a delay between downloads so the
 * browser does not swallow consecutive download triggers.
 */
export async function exportAllSlides(
  slides: SlideData[],
  rcForSlide: (slide: SlideData) => RenderContext,
  baseName: string,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  await loadCanvasFonts();
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const canvas = document.createElement("canvas");
    renderSlide(canvas, slide, rcForSlide(slide));
    await downloadCanvas(canvas, `${sanitizeFilename(baseName)}_${slide.position}.png`);
    onProgress?.(i + 1, slides.length);
    if (i < slides.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
}
