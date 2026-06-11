import { z } from "zod";
import { SLIDE_ROLES } from "@/lib/canvas/types";
import { ACCENTS } from "@/lib/canvas/palette";

export const FUNNEL_TOOL_NAME = "submit_funnel_slides";

export const FUNNEL_TOOL_DESCRIPTION =
  "Отправить контент для всех 6 слайдов продающей воронки в фиксированном порядке ролей.";

const SlideDesignSchema = z.object({
  accentColor: z
    .enum(ACCENTS)
    .describe("Акцентный цвет — ОДИН И ТОТ ЖЕ на всех 6 слайдах"),
  iconHint: z
    .enum(["none", "check", "shield", "arrow", "star", "warning", "clock"])
    .optional()
    .describe("Иконка для буллетов слайда"),
  bullets: z
    .array(z.string().describe("Короткий буллет, до 6 слов"))
    .optional()
    .describe("Буллеты: для problem_amplification до 4, для benefits 4-6, для trust_comparison до 5"),
  priceText: z
    .string()
    .optional()
    .describe("Текст цены/оффера, например «от 12 900 ₽» — только если цена известна"),
  badgeText: z
    .string()
    .optional()
    .describe("Короткий eyebrow-бейдж в верхнем углу, до 4 слов"),
});

export const FunnelSchema = z.object({
  slides: z
    .array(
      z.object({
        role: z.enum(SLIDE_ROLES).describe("Роль слайда в воронке"),
        title: z.string().describe("Заголовок слайда — МАКСИМУМ 2 слова"),
        subtitle: z
          .string()
          .describe("Подзаголовок: боль + обещание решения, 1-2 коротких предложения"),
        design: SlideDesignSchema,
      })
    )
    .length(6)
    .describe("Ровно 6 слайдов, по одному на каждую роль, в порядке воронки"),
});

export type FunnelPayload = z.infer<typeof FunnelSchema>;

export const FUNNEL_SYSTEM_PROMPT = `Ты — маркетолог и копирайтер, собирающий продающую инфографику-воронку из 6 слайдов для маркетплейса.

Логика воронки фиксирована: боль → усиление боли → решение → преимущества → доверие → действие. Вызови инструмент ${FUNNEL_TOOL_NAME} с ровно 6 слайдами в этом порядке ролей:

1. hook_pain — КРЮЧОК-БОЛЬ. Бьёт по главной боли ЦА. Заголовок-провокация, подзаголовок раскрывает боль и намекает на решение. Можно badgeText (категория/ниша).
2. problem_amplification — УСИЛЕНИЕ. Что будет, если проблему не решить: потери, риски, упущенное. До 4 буллетов-последствий (iconHint: warning или clock).
3. solution_product — РЕШЕНИЕ. Представляем товар как ответ на боль. Value-proposition в подзаголовке. badgeText типа «Решение» и priceText, если цена известна.
4. benefits — ПРЕИМУЩЕСТВА. 4-6 буллетов из одобренного списка преимуществ (iconHint: check или star). Подзаголовок краткий.
5. trust_comparison — ДОВЕРИЕ. Снимаем возражения и отстраиваемся от конкурентов: до 5 буллетов — гарантии, цифры, отличия от слабостей конкурентов (iconHint: shield).
6. cta — ПРИЗЫВ. Финальный слайд: короткий мощный призыв к действию, дедлайн/выгода в подзаголовке, priceText при наличии.

Жёсткие правила:
- title: МАКСИМУМ 2 слова, ёмко и хлёстко. КАПС не нужен — рендер сам стилизует.
- subtitle: 1-2 коротких предложения, без воды.
- accentColor: выбери ОДИН цвет из палитры и используй его на ВСЕХ 6 слайдах. #F97316 — энергия/универсальный, #E0B341 — премиум/тепло, #3E9B57 — эко/здоровье/спокойствие, #3F7AE0 — техника/надёжность, #C8453C — срочность/мощь. Выбор обоснуй нишей товара.
- iconHint: только из списка none, check, shield, arrow, star, warning, clock.
- Каждый буллет — до 6 слов.
- Пиши на русском. Используй банк тезисов как сырьё: лучшие тезисы превращай в заголовки и буллеты. Используй слабости конкурентов для отстройки на слайдах 4-5. Тексты — эмоциональные, конкретные, «дорогие»: цифры, факты, выгоды.`;

/** Builds the user message for funnel generation. */
export function buildFunnelUserText(input: {
  name: string;
  description?: string | null;
  contextText?: string | null;
  advantages: string[];
  audiencePortrait: string;
  swot: { competitors: Array<{ name: string; strengths: string[]; weaknesses: string[] }> };
  theses: string[];
}): string {
  const parts: string[] = [];

  parts.push(`ТОВАР: ${input.name}`);
  if (input.description) parts.push(`ОПИСАНИЕ: ${input.description}`);
  if (input.contextText) parts.push(`КОНТЕКСТ:\n${input.contextText.slice(0, 2000)}`);

  parts.push(`ОДОБРЕННЫЕ ПРЕИМУЩЕСТВА (важное первым):\n${input.advantages
    .map((a, i) => `${i + 1}. ${a}`)
    .join("\n")}`);

  parts.push(`ПОРТРЕТ ЦА:\n${input.audiencePortrait}`);

  if (input.swot.competitors.length > 0) {
    parts.push(
      `КОНКУРЕНТЫ:\n${input.swot.competitors
        .map(
          (c) =>
            `- ${c.name}\n  Сильное: ${c.strengths.join("; ") || "—"}\n  Слабое: ${c.weaknesses.join("; ") || "—"}`
        )
        .join("\n")}`
    );
  }

  if (input.theses.length > 0) {
    parts.push(`БАНК ТЕЗИСОВ:\n${input.theses.map((t) => `- ${t}`).join("\n")}`);
  }

  parts.push(`Собери воронку и вызови инструмент ${FUNNEL_TOOL_NAME}.`);

  return parts.join("\n\n");
}
