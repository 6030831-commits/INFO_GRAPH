"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import MermaidDiagram from "./MermaidDiagram";
import { countWords } from "@/lib/prompts/validate";

export type SwotCompetitor = {
  name: string;
  strengths: string[];
  weaknesses: string[];
};

export type ThesisItemDto = {
  id: string;
  text: string;
  source: string;
};

type Props = {
  projectId: string;
  initialAdvantages: string[];
  initialAudiencePortrait: string;
  initialSwot: { competitors: SwotCompetitor[] };
  initialMermaidSource: string;
  initialThesisItems: ThesisItemDto[];
};

const inputClass =
  "w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]";
const labelClass = "mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute";
const sectionClass = "rounded-lg border border-line bg-panel p-6";
const smallButtonClass =
  "rounded-md border border-line px-3 py-1.5 font-mono text-xs text-mute hover:border-steel hover:text-ink";

export default function AnalysisStepForm({
  projectId,
  initialAdvantages,
  initialAudiencePortrait,
  initialSwot,
  initialMermaidSource,
  initialThesisItems,
}: Props) {
  const router = useRouter();

  const [advantages, setAdvantages] = useState(initialAdvantages);
  const [audiencePortrait, setAudiencePortrait] = useState(initialAudiencePortrait);
  const [competitors, setCompetitors] = useState(initialSwot.competitors);
  const [mermaidSource, setMermaidSource] = useState(initialMermaidSource);
  const [showMermaidSource, setShowMermaidSource] = useState(false);
  const [thesisItems, setThesisItems] = useState(initialThesisItems);
  const [newThesis, setNewThesis] = useState("");

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [funnelState, setFunnelState] = useState<"idle" | "generating">("idle");
  const [funnelError, setFunnelError] = useState("");

  const portraitWords = countWords(audiencePortrait);

  const saveAnalysis = useCallback(async (): Promise<boolean> => {
    setSaveState("saving");
    try {
      const res = await fetch(`/api/projects/${projectId}/analysis`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          advantages: advantages.map((a) => a.trim()).filter(Boolean),
          audiencePortrait,
          swot: {
            competitors: competitors
              .filter((c) => c.name.trim())
              .map((c) => ({
                name: c.name.trim(),
                strengths: c.strengths.map((s) => s.trim()).filter(Boolean),
                weaknesses: c.weaknesses.map((w) => w.trim()).filter(Boolean),
              })),
          },
          mermaidSource,
        }),
      });
      if (!res.ok) throw new Error();
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    }
  }, [projectId, advantages, audiencePortrait, competitors, mermaidSource]);

  // --- Тезисы: CRUD сразу через API ---

  const addThesis = async () => {
    const text = newThesis.trim();
    if (!text) return;
    const res = await fetch("/api/thesis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, text }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setThesisItems((prev) => [...prev, data.item]);
    setNewThesis("");
  };

  const updateThesis = async (id: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    await fetch(`/api/thesis/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: trimmed }),
    });
  };

  const removeThesis = async (id: string) => {
    await fetch(`/api/thesis/${id}`, { method: "DELETE" });
    setThesisItems((prev) => prev.filter((t) => t.id !== id));
  };

  // --- Генерация воронки ---

  const generateFunnel = async () => {
    setFunnelError("");
    setFunnelState("generating");
    try {
      const saved = await saveAnalysis();
      if (!saved) throw new Error("Не удалось сохранить правки");

      const res = await fetch("/api/funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка генерации воронки");
      }
      router.push(`/projects/${projectId}/funnel`);
    } catch (err) {
      setFunnelError(err instanceof Error ? err.message : "Неизвестная ошибка");
      setFunnelState("idle");
    }
  };

  return (
    <div className="space-y-6">
      {/* Преимущества */}
      <section className={sectionClass}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Преимущества
          </h2>
          <span className="font-mono text-[11px] text-steel">до 4 слов, главное первым</span>
        </div>
        <ul className="space-y-2">
          {advantages.map((advantage, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-right font-mono text-xs text-steel">{i + 1}</span>
              <input
                value={advantage}
                onChange={(e) =>
                  setAdvantages((prev) => prev.map((a, j) => (j === i ? e.target.value : a)))
                }
                className={inputClass}
              />
              <button
                onClick={() => setAdvantages((prev) => prev.filter((_, j) => j !== i))}
                disabled={advantages.length <= 1}
                className="shrink-0 font-mono text-xs text-mute hover:text-[var(--color-accent-red)] disabled:text-steel"
                aria-label="Удалить преимущество"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <button
          onClick={() => setAdvantages((prev) => [...prev, ""])}
          disabled={advantages.length >= 7}
          className={`mt-3 ${smallButtonClass} disabled:text-steel`}
        >
          + Преимущество
        </button>
      </section>

      {/* Портрет ЦА */}
      <section className={sectionClass}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Портрет целевой аудитории
          </h2>
          <span
            className={`font-mono text-[11px] ${portraitWords > 80 ? "text-warn" : "text-steel"}`}
          >
            {portraitWords} / 80 слов
          </span>
        </div>
        <textarea
          value={audiencePortrait}
          onChange={(e) => setAudiencePortrait(e.target.value)}
          rows={4}
          className={`${inputClass} resize-y`}
        />
      </section>

      {/* SWOT конкурентов */}
      <section className={sectionClass}>
        <h2 className="mb-4 font-display text-lg font-semibold uppercase tracking-wide text-ink">
          Конкуренты: сильные и слабые стороны
        </h2>
        {competitors.length === 0 && (
          <div className="mb-3 rounded-md border border-line-soft bg-base px-4 py-6 text-center font-mono text-xs text-steel">
            Данных о конкурентах нет
          </div>
        )}
        <div className="space-y-4">
          {competitors.map((competitor, i) => (
            <div key={i} className="rounded-md border border-line-soft bg-base p-4">
              <div className="mb-3 flex items-center gap-2">
                <input
                  value={competitor.name}
                  onChange={(e) =>
                    setCompetitors((prev) =>
                      prev.map((c, j) => (j === i ? { ...c, name: e.target.value } : c))
                    )
                  }
                  placeholder="Название конкурента"
                  className={`${inputClass} font-display font-medium`}
                />
                <button
                  onClick={() => setCompetitors((prev) => prev.filter((_, j) => j !== i))}
                  className="shrink-0 font-mono text-xs text-mute hover:text-[var(--color-accent-red)]"
                  aria-label="Удалить конкурента"
                >
                  ✕
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    <span className="text-[var(--color-accent-green)]">Сильные стороны</span> (по
                    одной на строку)
                  </label>
                  <textarea
                    value={competitor.strengths.join("\n")}
                    onChange={(e) =>
                      setCompetitors((prev) =>
                        prev.map((c, j) =>
                          j === i ? { ...c, strengths: e.target.value.split("\n") } : c
                        )
                      )
                    }
                    rows={4}
                    className={`${inputClass} resize-y text-sm`}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    <span className="text-[var(--color-accent-red)]">Слабые стороны</span> (по
                    одной на строку)
                  </label>
                  <textarea
                    value={competitor.weaknesses.join("\n")}
                    onChange={(e) =>
                      setCompetitors((prev) =>
                        prev.map((c, j) =>
                          j === i ? { ...c, weaknesses: e.target.value.split("\n") } : c
                        )
                      )
                    }
                    rows={4}
                    className={`${inputClass} resize-y text-sm`}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() =>
            setCompetitors((prev) => [...prev, { name: "", strengths: [], weaknesses: [] }])
          }
          className={`mt-3 ${smallButtonClass}`}
        >
          + Конкурент
        </button>
      </section>

      {/* Mindmap */}
      <section className={sectionClass}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Mindmap позиционирования
          </h2>
          <button
            onClick={() => setShowMermaidSource((v) => !v)}
            className={smallButtonClass}
          >
            {showMermaidSource ? "Скрыть код" : "Править код"}
          </button>
        </div>
        {showMermaidSource && (
          <textarea
            value={mermaidSource}
            onChange={(e) => setMermaidSource(e.target.value)}
            rows={10}
            spellCheck={false}
            className={`${inputClass} mb-4 resize-y font-mono text-xs`}
          />
        )}
        <div className="rounded-md border border-line-soft bg-base p-4">
          <MermaidDiagram source={mermaidSource} />
        </div>
      </section>

      {/* Банк тезисов */}
      <section className={sectionClass}>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-ink">
            Банк тезисов
          </h2>
          <span className="font-mono text-[11px] text-steel">{thesisItems.length} шт.</span>
        </div>
        <p className="mb-4 text-sm text-mute">
          Хуки и продающие тезисы — материал для текстов воронки. Правьте, удаляйте, добавляйте свои.
        </p>
        <ul className="space-y-2">
          {thesisItems.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              <span
                className={`shrink-0 rounded bg-panel-2 px-2 py-0.5 font-mono text-[10px] uppercase ${
                  item.source === "ai" ? "text-[var(--color-accent-blue)]" : "text-[var(--color-accent-green)]"
                }`}
              >
                {item.source === "ai" ? "AI" : "Вы"}
              </span>
              <input
                defaultValue={item.text}
                onBlur={(e) => updateThesis(item.id, e.target.value)}
                className={inputClass}
              />
              <button
                onClick={() => removeThesis(item.id)}
                className="shrink-0 font-mono text-xs text-mute hover:text-[var(--color-accent-red)]"
                aria-label="Удалить тезис"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addThesis();
          }}
          className="mt-3 flex gap-2"
        >
          <input
            value={newThesis}
            onChange={(e) => setNewThesis(e.target.value)}
            placeholder="Новый тезис…"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={!newThesis.trim()}
            className={`shrink-0 ${smallButtonClass} disabled:text-steel`}
          >
            + Добавить
          </button>
        </form>
      </section>

      {/* Действия */}
      <section className="flex flex-wrap items-center gap-4">
        <Link
          href={`/projects/${projectId}/input`}
          className="font-mono text-xs text-mute hover:text-ink"
        >
          ← Шаг 1: ввод данных
        </Link>
        <span className="flex-1" />
        <span className="font-mono text-[11px] text-mute">
          {saveState === "saving" && "Сохраняем…"}
          {saveState === "saved" && "Сохранено"}
          {saveState === "error" && <span className="text-warn">Ошибка сохранения</span>}
        </span>
        <button onClick={saveAnalysis} className={smallButtonClass}>
          Сохранить правки
        </button>
        <button
          onClick={generateFunnel}
          disabled={funnelState !== "idle"}
          className="rounded-md bg-[var(--color-accent-orange)] px-6 py-3 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
        >
          {funnelState === "idle" ? "Сгенерировать воронку →" : "AI собирает воронку…"}
        </button>
        {funnelError && <span className="w-full font-mono text-xs text-warn">{funnelError}</span>}
      </section>
    </div>
  );
}
