// Canvas API требует Font Loading API — next/font генерирует хэшированные имена
// семейств, поэтому для рендера на canvas грузим Google Fonts напрямую (как в референсе).
export const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap";

const REQUIRED_FONTS = [
  '700 64px Oswald',
  '600 40px Oswald',
  '500 28px Oswald',
  '400 22px "IBM Plex Mono"',
  '500 24px "IBM Plex Mono"',
  '500 22px "IBM Plex Mono"',
];

let fontsReadyPromise: Promise<void> | null = null;

export function loadCanvasFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (fontsReadyPromise) return fontsReadyPromise;

  if (!document.querySelector(`link[href="${FONT_LINK}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_LINK;
    document.head.appendChild(link);
  }

  fontsReadyPromise = Promise.all(REQUIRED_FONTS.map((f) => document.fonts.load(f)))
    .then(() => document.fonts.ready)
    .then(() => undefined)
    .catch(() => undefined);

  return fontsReadyPromise;
}
