"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SlideCanvasPreview from "./SlideCanvasPreview";
import SlideThumbStrip from "./SlideThumbStrip";
import { ACCENTS } from "@/lib/canvas/palette";
import { countWords } from "@/lib/prompts/validate";
import { exportAllSlides, exportSingleSlide, loadImage } from "@/lib/canvas/exportSlide";
import type { IconHint, SlideData, SlideDesign } from "@/lib/canvas/types";

export type SlideDto = SlideData & { id: string; customAssetId: string | null };

type Props = {
  projectId: string;
  projectName: string;
  initialSlides: SlideDto[];
  productImageUrl: string | null;
  customImageUrls: Record<string, string | null>;
  nextStep?: { href: string; label: string; status: string };
  mode?: "funnel" | "export";
};

const ROLE_DESCRIPTIONS: Record<SlideData["role"], string> = {
  hook_pain: "Крючок: бьём по главной боли ЦА",
  problem_amplification: "Усиление: цена бездействия",
  solution_product: "Решение: товар как ответ на боль",
  benefits: "Преимущества: 4-6 буллетов",
  trust_comparison: "Доверие: гарантии и отстройка",
  cta: "Призыв: финальное действие",
};

const ICON_OPTIONS: { value: IconHint; label: string }[] = [
  { value: "none", label: "Без иконки" },
  { value: "check", label: "Галочка" },
  { value: "shield", label: "Щит" },
  { value: "arrow", label: "Стрелка" },
  { value: "star", label: "Звезда" },
  { value: "warning", label: "Внимание" },
  { value: "clock", label: "Часы" },
];

const BULLET_ROLES = new Set(["problem_amplification", "benefits", "trust_comparison"]);

const inputClass =
  "w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]";
const labelClass = "mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute";

export default function FunnelStepForm({
  projectId,
  projectName,
  initialSlides,
  productImageUrl,
  customImageUrls: initialCustomImageUrls,
  nextStep,
  mode = "funnel",
}: Props) {
  const router = useRouter();
  const [slides, setSlides] = useState(initialSlides);
  const [activeIndex, setActiveIndex] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [navigating, setNavigating] = useState(false);
  const [customImageUrls, setCustomImageUrls] = useState(initialCustomImageUrls);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [exportState, setExportState] = useState<"idle" | "single" | "all">("idle");
  const [exportProgress, setExportProgress] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  const dirtyIds = useRef(new Set<string>());
  const slidesRef = useRef(slides);
  slidesRef.current = slides;

  const active = slides[activeIndex];

  const saveSlide = useCallback(async (slide: SlideDto): Promise<boolean> => {
    setSaveState("saving");
    try {
      const res = await fetch(`/api/slides/${slide.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: slide.title,
          subtitle: slide.subtitle,
          design: slide.design,
        }),
      });
      if (!res.ok) throw new Error();
      dirtyIds.current.delete(slide.id);
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    }
  }, []);

  // Debounced autosave of edited slides.
  useEffect(() => {
    const timer = setInterval(() => {
      for (const id of dirtyIds.current) {
        const slide = slidesRef.current.find((s) => s.id === id);
        if (slide) saveSlide(slide);
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [saveSlide]);

  const updateActive = (patch: Partial<SlideDto>) => {
    setSlides((prev) =>
      prev.map((s, i) => {
        if (i !== activeIndex) return s;
        dirtyIds.current.add(s.id);
        return { ...s, ...patch };
      })
    );
    setSaveState("idle");
  };

  const updateDesign = (patch: Partial<SlideDesign>) => {
    updateActive({ design: { ...active.design, ...patch } });
  };

  // Same accent on all slides keeps the funnel coherent.
  const setAccentEverywhere = (accentColor: string) => {
    setSlides((prev) =>
      prev.map((s) => {
        dirtyIds.current.add(s.id);
        return { ...s, design: { ...s.design, accentColor } };
      })
    );
    setSaveState("idle");
  };

  const flushAndGo = async () => {
    if (!nextStep) return;
    setNavigating(true);
    try {
      const pending = slides.filter((s) => dirtyIds.current.has(s.id));
      for (const slide of pending) {
        const ok = await saveSlide(slide);
        if (!ok) throw new Error();
      }
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStep.status }),
      });
      router.push(nextStep.href);
    } catch {
      setNavigating(false);
    }
  };

  // --- Своё фото на слайд (режим экспорта) ---

  const handleCustomPhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", projectId);
      formData.append("kind", "slide_custom_photo");
      formData.append("slideRole", active.role);
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      if (!res.ok) return;
      const data = await res.json();

      const previousAssetId = active.customAssetId;
      await fetch(`/api/slides/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customAssetId: data.asset.id }),
      });
      if (previousAssetId) {
        await fetch(`/api/assets/${previousAssetId}`, { method: "DELETE" });
      }

      setSlides((prev) =>
        prev.map((s, i) => (i === activeIndex ? { ...s, customAssetId: data.asset.id } : s))
      );
      setCustomImageUrls((prev) => ({
        ...prev,
        [active.role]: "/api/files/" + data.asset.filePath.replace(/^uploads\//, ""),
      }));
    } finally {
      setPhotoUploading(false);
    }
  };

  const removeCustomPhoto = async () => {
    if (!active.customAssetId) return;
    const assetId = active.customAssetId;
    await fetch(`/api/slides/${active.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customAssetId: null }),
    });
    await fetch(`/api/assets/${assetId}`, { method: "DELETE" });
    setSlides((prev) =>
      prev.map((s, i) => (i === activeIndex ? { ...s, customAssetId: null } : s))
    );
    setCustomImageUrls((prev) => ({ ...prev, [active.role]: null }));
  };

  // --- Экспорт PNG ---

  const buildRenderContext = async (slide: SlideDto) => {
    const [productImage, customImage] = await Promise.all([
      loadImage(productImageUrl),
      loadImage(customImageUrls[slide.role]),
    ]);
    return { productImage, customImage, totalSlides: slides.length };
  };

  const exportActive = async () => {
    setExportState("single");
    try {
      const rc = await buildRenderContext(active);
      await exportSingleSlide(active, rc, projectName);
    } finally {
      setExportState("idle");
    }
  };

  const exportAll = async () => {
    setExportState("all");
    setExportProgress(`0 / ${slides.length}`);
    try {
      const contexts = new Map(
        await Promise.all(
          slides.map(async (s) => [s.id, await buildRenderContext(s)] as const)
        )
      );
      await exportAllSlides(
        slides,
        (slide) => contexts.get((slide as SlideDto).id) ?? {},
        projectName,
        (done, total) => setExportProgress(`${done} / ${total}`)
      );
    } finally {
      setExportState("idle");
      setExportProgress("");
    }
  };

  const titleWords = countWords(active.title);

  return (
    <div className="space-y-6">
      <SlideThumbStrip
        slides={slides}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
        productImageUrl={productImageUrl}
        customImageUrls={customImageUrls}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Превью */}
        <div>
          <SlideCanvasPreview
            slide={active}
            productImageUrl={productImageUrl}
            customImageUrl={customImageUrls[active.role]}
            totalSlides={slides.length}
            className="rounded-lg border border-line"
          />
          <div className="mt-2 text-center font-mono text-[11px] text-steel">
            {ROLE_DESCRIPTIONS[active.role]}
          </div>
        </div>

        {/* Редактор */}
        <div className="rounded-lg border border-line bg-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold uppercase tracking-wide text-ink">
              Слайд {active.position} / {slides.length}
            </h2>
            <span className="font-mono text-[11px] text-mute">
              {saveState === "saving" && "Сохраняем…"}
              {saveState === "saved" && "Сохранено"}
              {saveState === "error" && <span className="text-warn">Ошибка</span>}
            </span>
          </div>

          <label className={labelClass}>
            Заголовок{" "}
            <span className={titleWords > 2 ? "text-warn" : "text-steel"}>
              ({titleWords} / 2 слова)
            </span>
          </label>
          <input
            value={active.title}
            onChange={(e) => updateActive({ title: e.target.value })}
            className={`${inputClass} mb-4 font-display text-lg`}
          />

          <label className={labelClass}>Подзаголовок</label>
          <textarea
            value={active.subtitle}
            onChange={(e) => updateActive({ subtitle: e.target.value })}
            rows={3}
            className={`${inputClass} mb-4 resize-y text-sm`}
          />

          <label className={labelClass}>Акцентный цвет (на все слайды)</label>
          <div className="mb-4 flex gap-2">
            {ACCENTS.map((color) => (
              <button
                key={color}
                onClick={() => setAccentEverywhere(color)}
                className={`h-9 w-9 rounded-md border-2 transition-transform hover:scale-110 ${
                  active.design.accentColor === color
                    ? "border-ink"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Цвет ${color}`}
              />
            ))}
          </div>

          {BULLET_ROLES.has(active.role) && (
            <>
              <label className={labelClass}>Буллеты (по одному на строку)</label>
              <textarea
                value={(active.design.bullets ?? []).join("\n")}
                onChange={(e) => updateDesign({ bullets: e.target.value.split("\n") })}
                rows={5}
                className={`${inputClass} mb-4 resize-y text-sm`}
              />

              <label className={labelClass}>Иконка буллетов</label>
              <select
                value={active.design.iconHint ?? "none"}
                onChange={(e) => updateDesign({ iconHint: e.target.value as IconHint })}
                className={`${inputClass} mb-4`}
              >
                {ICON_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className={labelClass}>Цена / оффер</label>
              <input
                value={active.design.priceText ?? ""}
                onChange={(e) => updateDesign({ priceText: e.target.value || undefined })}
                placeholder="от 12 900 ₽"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Бейдж</label>
              <input
                value={active.design.badgeText ?? ""}
                onChange={(e) => updateDesign({ badgeText: e.target.value || undefined })}
                placeholder="Eyebrow-текст"
                className={inputClass}
              />
            </div>
          </div>

          {mode === "export" && (
            <div className="mt-4 border-t border-line-soft pt-4">
              <label className={labelClass}>Фото этого слайда</label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoUploading}
                  className="rounded-md border border-line px-3 py-1.5 font-mono text-xs text-mute hover:border-steel hover:text-ink disabled:text-steel"
                >
                  {photoUploading
                    ? "Загружаем…"
                    : customImageUrls[active.role]
                      ? "Заменить фото"
                      : "+ Своё фото"}
                </button>
                {customImageUrls[active.role] && (
                  <button
                    onClick={removeCustomPhoto}
                    className="rounded-md border border-line px-3 py-1.5 font-mono text-xs text-mute hover:border-[var(--color-accent-red)] hover:text-[var(--color-accent-red)]"
                  >
                    Убрать (фото товара)
                  </button>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleCustomPhoto(file);
                  e.target.value = "";
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Действия */}
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href={`/projects/${projectId}/${mode === "export" ? "funnel" : "analysis"}`}
          className="font-mono text-xs text-mute hover:text-ink"
        >
          {mode === "export" ? "← Шаг 3: воронка" : "← Шаг 2: анализ"}
        </Link>
        <span className="flex-1" />
        {mode === "export" && (
          <>
            <button
              onClick={exportActive}
              disabled={exportState !== "idle"}
              className="rounded-md border border-line px-5 py-3 font-display text-sm font-semibold uppercase tracking-wide text-ink hover:border-steel disabled:text-mute"
            >
              {exportState === "single" ? "Готовим PNG…" : `Скачать слайд ${active.position}`}
            </button>
            <button
              onClick={exportAll}
              disabled={exportState !== "idle"}
              className="rounded-md bg-[var(--color-accent-orange)] px-6 py-3 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
            >
              {exportState === "all" ? `Скачиваем… ${exportProgress}` : "Скачать все 6 PNG"}
            </button>
          </>
        )}
        {nextStep && (
          <button
            onClick={flushAndGo}
            disabled={navigating}
            className={`rounded-md px-6 py-3 font-display text-sm font-semibold uppercase tracking-wide disabled:cursor-default disabled:bg-line disabled:text-mute ${
              mode === "export"
                ? "border border-line bg-transparent text-ink hover:border-steel"
                : "bg-[var(--color-accent-orange)] text-base"
            }`}
          >
            {navigating ? "Сохраняем…" : nextStep.label}
          </button>
        )}
      </div>
    </div>
  );
}
