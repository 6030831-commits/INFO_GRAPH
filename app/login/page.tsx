"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Не удалось войти");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-lg border border-line bg-panel p-8"
      >
        <div className="mb-1 font-mono text-[11px] tracking-[2px] text-[var(--color-accent-orange)]">
          INFO_GRAPH
        </div>
        <h1 className="mb-6 font-display text-2xl font-semibold text-ink">
          Вход
        </h1>
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-wide text-mute">
          Пароль
        </label>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-md border border-line bg-base px-3 py-2 text-ink outline-none focus:border-[var(--color-accent-orange)]"
        />
        {error && (
          <div className="mb-4 font-mono text-xs text-warn">{error}</div>
        )}
        <button
          type="submit"
          disabled={loading || !password}
          className="w-full rounded-md bg-[var(--color-accent-orange)] py-2.5 font-display text-sm font-semibold uppercase tracking-wide text-base disabled:cursor-default disabled:bg-line disabled:text-mute"
        >
          {loading ? "Входим…" : "Войти"}
        </button>
      </form>
    </div>
  );
}
