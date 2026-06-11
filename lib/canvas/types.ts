export type SlideRole =
  | "hook_pain"
  | "problem_amplification"
  | "solution_product"
  | "benefits"
  | "trust_comparison"
  | "cta";

export const SLIDE_ROLES: SlideRole[] = [
  "hook_pain",
  "problem_amplification",
  "solution_product",
  "benefits",
  "trust_comparison",
  "cta",
];

export type IconHint = "none" | "check" | "shield" | "arrow" | "star" | "warning" | "clock";

export type SlideDesign = {
  accentColor: string;
  iconHint?: IconHint;
  layoutHint?: string;
  bullets?: string[];
  priceText?: string;
  badgeText?: string;
};

export type SlideData = {
  role: SlideRole;
  position: number;
  title: string;
  subtitle: string;
  design: SlideDesign;
};

export type RenderContext = {
  productImage?: HTMLImageElement | null;
  customImage?: HTMLImageElement | null;
  brand?: string;
  showBrand?: boolean;
  totalSlides?: number;
};

export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 900;
