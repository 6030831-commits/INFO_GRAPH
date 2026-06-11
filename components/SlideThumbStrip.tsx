"use client";

import SlideCanvasPreview from "./SlideCanvasPreview";
import type { SlideData } from "@/lib/canvas/types";

const ROLE_LABELS: Record<SlideData["role"], string> = {
  hook_pain: "Боль",
  problem_amplification: "Усиление",
  solution_product: "Решение",
  benefits: "Преимущества",
  trust_comparison: "Доверие",
  cta: "Призыв",
};

type Props = {
  slides: SlideData[];
  activeIndex: number;
  onSelect: (index: number) => void;
  productImageUrl?: string | null;
  customImageUrls?: Record<string, string | null | undefined>;
  brand?: string;
  showBrand?: boolean;
};

export default function SlideThumbStrip({
  slides,
  activeIndex,
  onSelect,
  productImageUrl,
  customImageUrls,
  brand,
  showBrand,
}: Props) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {slides.map((slide, i) => (
        <button
          key={slide.role}
          onClick={() => onSelect(i)}
          className={`shrink-0 w-32 overflow-hidden rounded-md border bg-base text-left transition-colors ${
            i === activeIndex ? "border-[var(--color-accent-orange)]" : "border-line hover:border-steel"
          }`}
        >
          <SlideCanvasPreview
            slide={slide}
            productImageUrl={productImageUrl}
            customImageUrl={customImageUrls?.[slide.role]}
            brand={brand}
            showBrand={showBrand}
            totalSlides={slides.length}
          />
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="font-mono text-[10px] text-mute">
              {i + 1} / {slides.length}
            </span>
            <span className="font-display text-[11px] font-medium text-ink">
              {ROLE_LABELS[slide.role]}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
