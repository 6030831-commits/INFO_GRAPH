import Link from "next/link";

const STEPS = [
  { step: 1, slug: "input", label: "Ввод" },
  { step: 2, slug: "analysis", label: "Анализ" },
  { step: 3, slug: "funnel", label: "Воронка" },
  { step: 4, slug: "export", label: "Экспорт" },
  { step: 5, slug: "texts", label: "Тексты" },
];

const STATUS_ORDER = ["input", "analysis", "funnel", "export", "texts"];

type Props = {
  projectId: string;
  currentStep: number;
  projectStatus: string;
};

export default function StepNav({ projectId, currentStep, projectStatus }: Props) {
  // status "analysis" means step 2 data exists → steps 1-2 reachable, etc.
  const reachableSteps = (STATUS_ORDER.indexOf(projectStatus) === -1
    ? 0
    : STATUS_ORDER.indexOf(projectStatus)) + 1;

  return (
    <nav className="mb-8 flex items-center gap-1">
      {STEPS.map(({ step, slug, label }, i) => {
        const isCurrent = step === currentStep;
        // Тексты зависят только от анализа — шаг 5 доступен сразу после шага 2.
        const isReachable = step <= reachableSteps || (step === 5 && reachableSteps >= 2);

        const inner = (
          <span
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wide transition-colors ${
              isCurrent
                ? "bg-panel-2 text-[var(--color-accent-orange)]"
                : isReachable
                  ? "text-mute hover:bg-panel hover:text-ink"
                  : "text-steel"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                isCurrent
                  ? "border-[var(--color-accent-orange)] text-[var(--color-accent-orange)]"
                  : isReachable
                    ? "border-line text-mute"
                    : "border-line-soft text-steel"
              }`}
            >
              {step}
            </span>
            {label}
          </span>
        );

        return (
          <div key={slug} className="flex items-center gap-1">
            {i > 0 && <span className="h-px w-4 bg-line" />}
            {isReachable && !isCurrent ? (
              <Link href={`/projects/${projectId}/${slug}`}>{inner}</Link>
            ) : (
              inner
            )}
          </div>
        );
      })}
    </nav>
  );
}
