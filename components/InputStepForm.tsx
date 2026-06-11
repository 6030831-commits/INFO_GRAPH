"use client";

import { useCallback, useEffect, useRef, useState, DragEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";

export type AssetDto = {
  id: string;
  kind: string;
  filePath: string;
  mimeType: string;
  isMain?: boolean;
};

export type CompetitorSourceDto = {
  id: string;
  type: string;
  value: string;
  status: string;
};

type Props = {
  projectId: string;
  initialName: string;
  initialDescription: string;
  initialContextText: string;
  initialAssets: AssetDto[];
  initialSources: CompetitorSourceDto[];
};

export function assetUrl(filePath: string) {
  return "/api/files/" + filePath.replace(/^uploads\//, "");
}

const SOURCE_LABELS: Record<string, string> = {
  url: "URL",
  search_query: "Запрос",
  screenshot: "Скриншот",
};

const STATUS_LABELS: Record<string, { text: string; className: string }> = {
  pending: { text: "ожидает", className: "text-mute" },
  scraped: { text: "собрано", className: "text-[var(--color-accent-green)]" },
  failed: { text: "ошибка", className: "text-[var(--color-accent-red)]" },
};

export default function InputStepForm({
  projectId,
  initialName,
  initialDescription,
  initialContextText,
  initialAssets,
  initialSources,
}: Props) {
  const router = useRouter();

  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [contextText, setContextText] = useState(initialContextText);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const [assets, setAssets] = useState(initialAssets);
  const [sources, setSources] = useState(initialSources);

  const [photoDragOver, setPhotoDragOver] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [urlValue, setUrlValue] = useState("");
  const [queryValue, setQueryValue] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [screenshotUploading, setScreenshotUploading] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  const [analysisState, setAnalysisState] = useState<"idle" | "scraping" | "analyzing">("idle");
  const [analysisError, setAnalysisError] = useState("");

  const productPhotos = assets.filter((a) => a.kind === "product_photo");
  const screenshotAssets = new Map(
    assets.filter((a) => a.kind === "competitor_screenshot").map((a) => [a.id, a])
  );

  const saveFields = useCallback(async () => {
    setSaveState("saving");
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, contextText }),
      });
      if (!res.ok) throw new Error();
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [projectId, name, description, contextText]);

  const uploadFile = async (file: File, kind: string): Promise<AssetDto | null> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("projectId", projectId);
    formData.append("kind", kind);
    const res = await fetch("/api/uploads", { method: "POST", body: formData });
    if (!res.ok) return null;
    const data = await res.json();
    return data.asset as AssetDto;
  };

  const handleProductPhotos = async (files: File[] | FileList) => {
    setPhotoUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const asset = await uploadFile(file, "product_photo");
        if (asset) setAssets((prev) => [...prev, asset]);
      }
    } finally {
      setPhotoUploading(false);
    }
  };

  const onPhotoDrop = (e: DragEvent) => {
    e.preventDefault();
    setPhotoDragOver(false);
    if (e.dataTransfer.files?.length) handleProductPhotos(e.dataTransfer.files);
  };

  const removeProductPhoto = async (id: string) => {
    const wasMain = assets.find((a) => a.id === id)?.isMain;
    await fetch(`/api/assets/${id}`, { method: "DELETE" });
    setAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      // Сервер переназначает главное на самое раннее — повторяем локально.
      if (wasMain) {
        const candidate = next.find((a) => a.kind === "product_photo");
        if (candidate) {
          return next.map((a) => (a.id === candidate.id ? { ...a, isMain: true } : a));
        }
      }
      return next;
    });
  };

  const makeMainPhoto = async (id: string) => {
    await fetch(`/api/assets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isMain: true }),
    });
    setAssets((prev) =>
      prev.map((a) =>
        a.kind === "product_photo" ? { ...a, isMain: a.id === id } : a
      )
    );
  };

  const addSource = async (type: "url" | "search_query", value: string) => {
    setSourceError("");
    const trimmed = value.trim();
    if (!trimmed) return;
    const res = await fetch("/api/competitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, type, value: trimmed }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSourceError(data.error || "Не удалось добавить источник");
      return;
    }
    setSources((prev) => [...prev, data.source]);
    if (type === "url") setUrlValue("");
    else setQueryValue("");
  };

  const onUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    addSource("url", urlValue);
  };

  const onQuerySubmit = (e: FormEvent) => {
    e.preventDefault();
    addSource("search_query", queryValue);
  };

  const handleScreenshots = async (files: File[] | FileList) => {
    setScreenshotUploading(true);
    setSourceError("");
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const asset = await uploadFile(file, "competitor_screenshot");
        if (!asset) continue;
        const res = await fetch("/api/competitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId, type: "screenshot", value: asset.id }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        setAssets((prev) => [...prev, asset]);
        setSources((prev) => [...prev, data.source]);
      }
    } finally {
      setScreenshotUploading(false);
      if (screenshotInputRef.current) screenshotInputRef.current.value = "";
    }
  };

  // Ctrl+V: вставка скриншотов конкурентов из буфера обмена.
  const handleScreenshotsRef = useRef(handleScreenshots);
  handleScreenshotsRef.current = handleScreenshots;

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Не перехватываем вставку текста в поля ввода.
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const files = Array.from(e.clipboardData?.items ?? [])
        .filter((item) => item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null);
      if (files.length > 0) {
        e.preventDefault();
        handleScreenshotsRef.current(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const removeSource = async (id: string) => {
    const source = sources.find((s) => s.id === id);
    await fetch(`/api/competitors/${id}`, { method: "DELETE" });
    setSources((prev) => prev.filter((s) => s.id !== id));
    if (source?.type === "screenshot") {
      setAssets((prev) => prev.filter((a) => a.id !== source.value));
    }
  };

  const runAnalysis = async () => {
    setAnalysisError("");
    if (!name.trim()) {
      setAnalysisError("Укажите название товара");
      return;
    }
    setAnalysisState("scraping");
    try {
      await saveFields();

      if (sources.some((s) => s.type !== "screenshot" && s.status === "pending")) {
        const scrapeRes = await fetch("/api/scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId }),
        });
        if (!scrapeRes.ok) {
          const data = await scrapeRes.json().catch(() => ({}));
          throw new Error(data.error || "Ошибка скрейпинга конкурентов");
        }
      }

      setAnalysisState("analyzing");
      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!analyzeRes.ok) {
        const data = await analyzeRes.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка анализа");
      }

      router.push(`/projects/${projectId}/analysis`);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : "Неизвестная ошибка");
      setAnalysisState("idle");
    }
  };

  const inputClass =
    "w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]";
  const labelClass = "mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute";

  return (
    <div className="space-y-6">
      {/* Товар */}
      <section className="rounded-lg border border-line bg-panel p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Товар
          </h2>
          <span className="font-mono text-[11px] text-mute">
            {saveState === "saving" && "Сохраняем…"}
            {saveState === "saved" && "Сохранено"}
            {saveState === "error" && <span className="text-warn">Ошибка сохранения</span>}
          </span>
        </div>

        <label className={labelClass}>Название товара</label>
        <input
          value={name}
          onChange={(e) => { setName(e.target.value); setSaveState("idle"); }}
          onBlur={saveFields}
          className={`${inputClass} mb-4`}
        />

        <label className={labelClass}>Краткое описание</label>
        <input
          value={description}
          onChange={(e) => { setDescription(e.target.value); setSaveState("idle"); }}
          onBlur={saveFields}
          placeholder="Что продаём, в двух словах"
          className={`${inputClass} mb-4`}
        />

        <label className={labelClass}>Контекст для анализа</label>
        <textarea
          value={contextText}
          onChange={(e) => { setContextText(e.target.value); setSaveState("idle"); }}
          onBlur={saveFields}
          placeholder="Характеристики, цена, особенности, ссылка на карточку — всё, что поможет AI понять товар"
          rows={5}
          className={`${inputClass} resize-y`}
        />
      </section>

      {/* Фото товара */}
      <section className="rounded-lg border border-line bg-panel p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Фото товара
          </h2>
          <span className="font-mono text-[11px] text-steel">
            главное фото попадёт на слайды
          </span>
        </div>

        {productPhotos.length > 0 && (
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {productPhotos.map((photo) => (
              <div
                key={photo.id}
                className={`group relative overflow-hidden rounded-md border-2 ${
                  photo.isMain ? "border-[var(--color-accent-orange)]" : "border-line"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(photo.filePath)}
                  alt="Фото товара"
                  className="h-36 w-full object-cover"
                />
                {photo.isMain && (
                  <span className="absolute left-2 top-2 rounded bg-[var(--color-accent-orange)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-base">
                    Главное
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                  {!photo.isMain ? (
                    <button
                      onClick={() => makeMainPhoto(photo.id)}
                      className="rounded bg-black/60 px-2 py-1 font-mono text-[10px] text-ink hover:text-[var(--color-accent-orange)]"
                    >
                      ★ Сделать главным
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    onClick={() => removeProductPhoto(photo.id)}
                    className="rounded bg-black/60 px-2 py-1 font-mono text-[10px] text-mute hover:text-[var(--color-accent-red)]"
                    aria-label="Удалить фото"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div
          onDrop={onPhotoDrop}
          onDragOver={(e) => { e.preventDefault(); setPhotoDragOver(true); }}
          onDragLeave={() => setPhotoDragOver(false)}
          onClick={() => photoInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed transition-colors ${
            productPhotos.length > 0 ? "h-24" : "h-48"
          } ${
            photoDragOver
              ? "border-[var(--color-accent-orange)] bg-panel-2"
              : "border-line hover:border-steel"
          }`}
        >
          <span className="font-display text-sm font-medium uppercase tracking-wide text-mute">
            {photoUploading
              ? "Загружаем…"
              : productPhotos.length > 0
                ? "+ Добавить ещё фото"
                : "Перетащите фото сюда или нажмите"}
          </span>
          <span className="mt-1 font-mono text-[11px] text-steel">
            PNG / JPG / WEBP, можно несколько
          </span>
        </div>

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleProductPhotos(e.target.files);
            e.target.value = "";
          }}
        />
      </section>

      {/* Конкуренты */}
      <section className="rounded-lg border border-line bg-panel p-6">
        <h2 className="mb-1 font-display text-lg font-semibold uppercase tracking-wide text-ink">
          Конкуренты
        </h2>
        <p className="mb-4 text-sm text-mute">
          Ссылки на карточки, поисковые запросы для Firecrawl и скриншоты инфографик конкурентов.{" "}
          <span className="font-mono text-[11px] text-steel">
            Ctrl+V — вставить скриншот из буфера обмена
          </span>
        </p>

        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <form onSubmit={onUrlSubmit} className="flex gap-2">
            <input
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder="https://www.avito.ru/…"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={!urlValue.trim()}
              className="shrink-0 rounded-md border border-line px-4 font-mono text-xs text-ink hover:border-steel disabled:text-mute"
            >
              + URL
            </button>
          </form>

          <form onSubmit={onQuerySubmit} className="flex gap-2">
            <input
              value={queryValue}
              onChange={(e) => setQueryValue(e.target.value)}
              placeholder="Поисковый запрос, например: тепловизор для охоты"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={!queryValue.trim()}
              className="shrink-0 rounded-md border border-line px-4 font-mono text-xs text-ink hover:border-steel disabled:text-mute"
            >
              + Запрос
            </button>
          </form>
        </div>

        <button
          onClick={() => screenshotInputRef.current?.click()}
          disabled={screenshotUploading}
          className="mb-4 rounded-md border border-dashed border-line px-4 py-2 font-mono text-xs text-mute hover:border-steel hover:text-ink disabled:text-steel"
        >
          {screenshotUploading ? "Загружаем…" : "+ Скриншоты конкурентов"}
        </button>
        <input
          ref={screenshotInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleScreenshots(e.target.files);
          }}
        />

        {sourceError && <div className="mb-3 font-mono text-xs text-warn">{sourceError}</div>}

        {sources.length === 0 ? (
          <div className="rounded-md border border-line-soft bg-base px-4 py-6 text-center font-mono text-xs text-steel">
            Конкуренты пока не добавлены — анализ можно запустить и без них
          </div>
        ) : (
          <ul className="space-y-2">
            {sources.map((source) => {
              const screenshot =
                source.type === "screenshot" ? screenshotAssets.get(source.value) : null;
              const status = STATUS_LABELS[source.status] ?? STATUS_LABELS.pending;
              return (
                <li
                  key={source.id}
                  className="flex items-center gap-3 rounded-md border border-line-soft bg-base px-3 py-2"
                >
                  <span className="shrink-0 rounded bg-panel-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-mute">
                    {SOURCE_LABELS[source.type] ?? source.type}
                  </span>
                  {screenshot ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={assetUrl(screenshot.filePath)}
                      alt="Скриншот конкурента"
                      className="h-10 w-16 rounded border border-line object-cover"
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{source.value}</span>
                  )}
                  {screenshot && <span className="min-w-0 flex-1" />}
                  <span className={`shrink-0 font-mono text-[10px] uppercase ${status.className}`}>
                    {status.text}
                  </span>
                  <button
                    onClick={() => removeSource(source.id)}
                    className="shrink-0 font-mono text-xs text-mute hover:text-[var(--color-accent-red)]"
                    aria-label="Удалить источник"
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Запуск анализа */}
      <section className="flex items-center gap-4">
        <button
          onClick={runAnalysis}
          disabled={analysisState !== "idle"}
          className="rounded-md bg-[var(--color-accent-orange)] px-6 py-3 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
        >
          {analysisState === "idle" && "Запустить анализ →"}
          {analysisState === "scraping" && "Собираем данные конкурентов…"}
          {analysisState === "analyzing" && "AI анализирует товар…"}
        </button>
        {analysisError && <span className="font-mono text-xs text-warn">{analysisError}</span>}
      </section>
    </div>
  );
}
