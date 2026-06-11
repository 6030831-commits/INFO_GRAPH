"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contextText, setContextText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, contextText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось создать проект");
        return;
      }
      router.push(`/projects/${data.project.id}/input`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl flex-1 px-4 py-12">
      <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
        INFO_GRAPH
      </div>
      <h1 className="mb-6 font-display text-3xl font-semibold text-ink">Новый проект</h1>
      <form onSubmit={onSubmit} className="rounded-lg border border-line bg-panel p-6">
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute">
          Название проекта
        </label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Например: Тепловизор Pulsar"
          className="mb-4 w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]"
        />

        <label className="mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute">
          Краткое описание (необязательно)
        </label>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Что продаём, в двух словах"
          className="mb-4 w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]"
        />

        <label className="mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute">
          Контекст для анализа (необязательно)
        </label>
        <textarea
          value={contextText}
          onChange={(e) => setContextText(e.target.value)}
          placeholder="Характеристики, цена, особенности — всё, что поможет AI понять товар"
          rows={5}
          className="mb-4 w-full resize-y rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]"
        />

        {error && <div className="mb-4 font-mono text-xs text-warn">{error}</div>}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="rounded-md bg-[var(--color-accent-orange)] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
          >
            {loading ? "Создаём…" : "Создать"}
          </button>
          <Link href="/" className="font-mono text-xs text-mute hover:text-ink">
            Отмена
          </Link>
        </div>
      </form>
    </div>
  );
}
