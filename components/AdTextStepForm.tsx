"use client";

import { useRef, useState } from "react";
import Link from "next/link";

export type AdTextDto = {
  id: string;
  variant: number;
  formula: string;
  title: string;
  description: string;
  keywords: string[];
};

type Props = {
  projectId: string;
  initialKeywordsText: string;
  initialAdTexts: AdTextDto[];
};

const FORMULA_LABELS: Record<string, { name: string; hint: string }> = {
  aida: { name: "AIDA", hint: "внимание → интерес → желание → действие" },
  pas: { name: "PAS", hint: "боль → усиление → решение" },
  odc: { name: "ODC", hint: "оффер → ограничение → призыв" },
};

const inputClass =
  "w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]";
const labelClass = "mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute";
const sectionClass = "rounded-lg border border-line bg-panel p-6";
const smallButtonClass =
  "rounded-md border border-line px-3 py-1.5 font-mono text-xs text-mute hover:border-steel hover:text-ink";

export default function AdTextStepForm({
  projectId,
  initialKeywordsText,
  initialAdTexts,
}: Props) {
  const [keywordsText, setKeywordsText] = useState(initialKeywordsText);
  const [keywordsSaveState, setKeywordsSaveState] = useState<"idle" | "saving" | "saved">("idle");

  const [harvestQuery, setHarvestQuery] = useState("");
  const [harvestState, setHarvestState] = useState<"idle" | "loading">("idle");
  const [harvestedKeywords, setHarvestedKeywords] = useState<string[]>([]);
  const [harvestError, setHarvestError] = useState("");

  const [adTexts, setAdTexts] = useState(initialAdTexts);
  const [generateState, setGenerateState] = useState<"idle" | "generating">("idle");
  const [generateError, setGenerateError] = useState("");

  const [copied, setCopied] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const keywordLines = keywordsText
    .split("\n")
    .map((k) => k.trim())
    .filter(Boolean);

  const saveKeywords = async (value: string) => {
    setKeywordsSaveState("saving");
    try {
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywordsText: value }),
      });
      setKeywordsSaveState("saved");
    } catch {
      setKeywordsSaveState("idle");
    }
  };

  const harvestKeywords = async () => {
    const query = harvestQuery.trim();
    if (!query) return;
    setHarvestState("loading");
    setHarvestError("");
    try {
      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка сбора ключей");
      setHarvestedKeywords(
        (data.keywords as string[]).filter((k) => !keywordLines.includes(k))
      );
    } catch (err) {
      setHarvestError(err instanceof Error ? err.message : "Неизвестная ошибка");
    } finally {
      setHarvestState("idle");
    }
  };

  const addHarvestedKeyword = (keyword: string) => {
    const next = keywordsText.trim() ? `${keywordsText.trimEnd()}\n${keyword}` : keyword;
    setKeywordsText(next);
    setHarvestedKeywords((prev) => prev.filter((k) => k !== keyword));
    saveKeywords(next);
  };

  const generateTexts = async () => {
    setGenerateState("generating");
    setGenerateError("");
    try {
      await saveKeywords(keywordsText);
      const res = await fetch("/api/adtext", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка генерации текстов");
      setAdTexts(
        (data.adTexts as Array<AdTextDto & { keywordsJson: string }>).map((t) => ({
          id: t.id,
          variant: t.variant,
          formula: t.formula,
          title: t.title,
          description: t.description,
          keywords: JSON.parse(t.keywordsJson ?? "[]"),
        }))
      );
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : "Неизвестная ошибка");
    } finally {
      setGenerateState("idle");
    }
  };

  const updateAdText = (id: string, patch: Partial<AdTextDto>) => {
    setAdTexts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const saveAdText = async (id: string) => {
    const adText = adTexts.find((t) => t.id === id);
    if (!adText) return;
    await fetch(`/api/adtext/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: adText.title, description: adText.description }),
    });
  };

  const copyToClipboard = async (text: string, marker: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(marker);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(""), 1500);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Ключевые запросы */}
      <section className={sectionClass}>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Ключевые запросы
          </h2>
          <span className="font-mono text-[11px] text-mute">
            {keywordsSaveState === "saving" && "Сохраняем…"}
            {keywordsSaveState === "saved" && "Сохранено"}
          </span>
        </div>
        <p className="mb-4 text-sm text-mute">
          По одному на строку. Источники: «Аналитика спроса» в кабинете Авито, Яндекс Wordstat —
          или соберите автоматически из выдачи Авито.
        </p>

        <textarea
          value={keywordsText}
          onChange={(e) => {
            setKeywordsText(e.target.value);
            setKeywordsSaveState("idle");
          }}
          onBlur={() => saveKeywords(keywordsText)}
          placeholder={"тепловизор для охоты\nтепловизионный монокуляр\n…"}
          rows={5}
          className={`${inputClass} mb-4 resize-y font-mono text-sm`}
        />

        <div className="flex gap-2">
          <input
            value={harvestQuery}
            onChange={(e) => setHarvestQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") harvestKeywords();
            }}
            placeholder="Запрос для сбора ключей с Авито, например: тепловизор"
            className={inputClass}
          />
          <button
            onClick={harvestKeywords}
            disabled={harvestState !== "idle" || !harvestQuery.trim()}
            className={`shrink-0 ${smallButtonClass} disabled:text-steel`}
          >
            {harvestState === "loading" ? "Собираем…" : "Собрать ключи с Авито"}
          </button>
        </div>

        {harvestError && <div className="mt-3 font-mono text-xs text-warn">{harvestError}</div>}

        {harvestedKeywords.length > 0 && (
          <div className="mt-4">
            <div className={labelClass}>Найденные ключи — нажмите, чтобы добавить</div>
            <div className="flex flex-wrap gap-2">
              {harvestedKeywords.map((keyword) => (
                <button
                  key={keyword}
                  onClick={() => addHarvestedKeyword(keyword)}
                  className="rounded-full border border-line bg-base px-3 py-1 font-mono text-xs text-mute hover:border-[var(--color-accent-orange)] hover:text-ink"
                >
                  + {keyword}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Генерация */}
      <section className="flex flex-wrap items-center gap-4">
        <button
          onClick={generateTexts}
          disabled={generateState !== "idle"}
          className="rounded-md bg-[var(--color-accent-orange)] px-6 py-3 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
        >
          {generateState === "generating"
            ? "AI пишет тексты…"
            : adTexts.length > 0
              ? "Сгенерировать заново"
              : "Сгенерировать 3 текста"}
        </button>
        {generateError && <span className="font-mono text-xs text-warn">{generateError}</span>}
        {adTexts.length > 0 && generateState === "idle" && (
          <span className="font-mono text-[11px] text-steel">
            ротация текстов раз в 1-2 недели поднимает объявление в выдаче
          </span>
        )}
      </section>

      {/* Варианты */}
      {adTexts.map((adText) => {
        const formula = FORMULA_LABELS[adText.formula] ?? {
          name: adText.formula,
          hint: "",
        };
        const titleLength = adText.title.length;
        return (
          <section key={adText.id} className={sectionClass}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-3 font-display text-lg font-semibold uppercase tracking-wide text-ink">
                Вариант {adText.variant}
                <span className="rounded bg-panel-2 px-2 py-0.5 font-mono text-[11px] text-[var(--color-accent-blue)]">
                  {formula.name}
                </span>
              </h2>
              <span className="font-mono text-[11px] text-steel">{formula.hint}</span>
            </div>

            <label className={labelClass}>
              Заголовок{" "}
              <span
                className={
                  titleLength > 50
                    ? "text-[var(--color-accent-red)]"
                    : titleLength > 40
                      ? "text-warn"
                      : "text-steel"
                }
              >
                ({titleLength} / 50{titleLength > 40 && titleLength <= 50 ? " — мобайл обрежет после 40" : ""})
              </span>
            </label>
            <div className="mb-4 flex gap-2">
              <input
                value={adText.title}
                onChange={(e) => updateAdText(adText.id, { title: e.target.value })}
                onBlur={() => saveAdText(adText.id)}
                className={`${inputClass} font-display`}
              />
              <button
                onClick={() => copyToClipboard(adText.title, `${adText.id}-title`)}
                className={`shrink-0 ${smallButtonClass}`}
              >
                {copied === `${adText.id}-title` ? "Скопировано ✓" : "Копировать"}
              </button>
            </div>

            <label className={labelClass}>
              Описание <span className="text-steel">({adText.description.length} символов)</span>
            </label>
            <textarea
              value={adText.description}
              onChange={(e) => updateAdText(adText.id, { description: e.target.value })}
              onBlur={() => saveAdText(adText.id)}
              rows={12}
              className={`${inputClass} mb-3 resize-y text-sm leading-relaxed`}
            />
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => copyToClipboard(adText.description, `${adText.id}-desc`)}
                className={smallButtonClass}
              >
                {copied === `${adText.id}-desc` ? "Скопировано ✓" : "Копировать описание"}
              </button>
            </div>

            {adText.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {adText.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full bg-panel-2 px-2.5 py-0.5 font-mono text-[10px] text-mute"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <div className="flex items-center gap-4">
        <Link
          href={`/projects/${projectId}/export`}
          className="font-mono text-xs text-mute hover:text-ink"
        >
          ← Шаг 4: экспорт
        </Link>
      </div>
    </div>
  );
}
