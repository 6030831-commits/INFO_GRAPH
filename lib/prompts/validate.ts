/**
 * Post-processing after zod validation: hard caps on word counts so the
 * canvas renderer never receives layout-breaking strings.
 */

/** Trims a string to at most `maxWords` words. */
export function trimWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(" ");
}

/** Slide title: at most 2 words. */
export function clampSlideTitle(title: string): string {
  return trimWords(title, 2);
}

/** Advantage line: at most 4 words. */
export function clampAdvantage(advantage: string): string {
  return trimWords(advantage, 4);
}

/** Audience portrait: at most 80 words. */
export function clampAudiencePortrait(portrait: string): string {
  return trimWords(portrait, 80);
}

/** Trims a string to at most `maxChars` characters, cutting at a word boundary. */
export function clampChars(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const cut = trimmed.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
}

/** Counts words in a string (used by UI counters too). */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}
