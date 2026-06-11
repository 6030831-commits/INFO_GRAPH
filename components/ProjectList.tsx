"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Project = {
  id: string;
  name: string;
  description: string | null;
  status: string;
  updatedAt: string;
};

const STATUS_LABELS: Record<string, string> = {
  input: "Ввод данных",
  analysis: "Анализ",
  funnel: "Воронка",
  export: "Экспорт",
  texts: "Тексты",
};

const STATUS_STEP: Record<string, string> = {
  input: "input",
  analysis: "analysis",
  funnel: "funnel",
  export: "export",
  texts: "texts",
};

export default function ProjectList({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const onDelete = async (id: string) => {
    if (!confirm("Удалить проект безвозвратно?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-panel/50 p-10 text-center text-mute">
        Пока нет проектов. Создайте первый, чтобы начать.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {projects.map((project) => (
        <div
          key={project.id}
          className="flex items-center justify-between gap-4 rounded-lg border border-line bg-panel p-4 transition-colors hover:border-[var(--color-accent-orange)]"
        >
          <Link href={`/projects/${project.id}/${STATUS_STEP[project.status] ?? "input"}`} className="flex-1">
            <div className="font-display text-lg font-medium text-ink">{project.name}</div>
            {project.description && (
              <div className="mt-1 line-clamp-1 text-sm text-mute">{project.description}</div>
            )}
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full border border-line-soft bg-panel-2 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide text-steel">
                {STATUS_LABELS[project.status] ?? project.status}
              </span>
              <span className="font-mono text-[11px] text-steel">
                {new Date(project.updatedAt).toLocaleString("ru-RU")}
              </span>
            </div>
          </Link>
          <button
            onClick={() => onDelete(project.id)}
            disabled={deletingId === project.id}
            className="shrink-0 rounded-md border border-line px-3 py-1.5 font-mono text-xs text-mute transition-colors hover:border-[var(--color-accent-red)] hover:text-[var(--color-accent-red)] disabled:opacity-50"
          >
            {deletingId === project.id ? "Удаление…" : "Удалить"}
          </button>
        </div>
      ))}
    </div>
  );
}
