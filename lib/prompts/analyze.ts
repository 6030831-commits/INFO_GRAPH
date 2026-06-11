import { z } from "zod";

export const ANALYZE_TOOL_NAME = "submit_analysis";

export const ANALYZE_TOOL_DESCRIPTION =
  "Отправить результат маркетингового анализа товара: преимущества, портрет ЦА, SWOT конкурентов, mindmap и банк тезисов.";

export const AnalysisSchema = z.object({
  advantages: z
    .array(z.string().describe("Краткое преимущество, максимум 4 слова"))
    .min(5)
    .max(7)
    .describe("5-7 преимуществ товара, самое важное первым"),
  audiencePortrait: z
    .string()
    .describe("Портрет целевой аудитории, не более 80 слов"),
  swot: z.object({
    competitors: z
      .array(
        z.object({
          name: z.string().describe("Название/идентификатор конкурента"),
          strengths: z.array(z.string()).describe("Сильные стороны конкурента"),
          weaknesses: z.array(z.string()).describe("Слабые стороны конкурента"),
        })
      )
      .describe("SWOT-разбор каждого конкурента; пустой массив, если данных о конкурентах нет"),
  }),
  mermaidSource: z
    .string()
    .describe("Mermaid mindmap с разбором позиционирования товара"),
  thesisBank: z
    .array(z.string().describe("Короткий продающий тезис или хук"))
    .min(5)
    .max(12)
    .describe("5-12 маркетинговых тезисов для будущей воронки"),
});

export type AnalysisPayload = z.infer<typeof AnalysisSchema>;

export const ANALYZE_SYSTEM_PROMPT = `Ты — опытный маркетолог-стратег, специализирующийся на продающих инфографиках для маркетплейсов (Avito, Wildberries, Ozon).

Твоя задача — проанализировать товар, его контекст и материалы конкурентов, затем вызвать инструмент ${ANALYZE_TOOL_NAME} со структурированным результатом.

Правила:

1. ПРЕИМУЩЕСТВА (advantages): ровно 5-7 пунктов, каждый НЕ ДЛИННЕЕ 4 слов. Самое сильное преимущество — первым. Конкретика вместо общих слов: «Гарантия 2 года» лучше, чем «Надёжный товар». Пиши на русском.

2. ПОРТРЕТ ЦА (audiencePortrait): не более 80 слов. Кто покупает, какую боль решает покупка, что для покупателя критично при выборе, какие возражения у него есть.

3. SWOT КОНКУРЕНТОВ (swot.competitors): по одному объекту на каждого конкурента из предоставленных материалов (скрейпленный текст и/или скриншоты). Имя конкурента бери из материала. В strengths — что у конкурента сделано сильно (чему стоит противопоставиться), в weaknesses — где он проседает (что можно обыграть в нашу пользу). Если материалов о конкурентах нет — верни пустой массив.

4. MINDMAP (mermaidSource): диаграмма mermaid в синтаксисе mindmap. Шаблон:
mindmap
  root((Название товара))
    Преимущества
      Пункт 1
      Пункт 2
    Целевая аудитория
      Сегмент 1
      Сегмент 2
    Боли клиента
      Боль 1
      Боль 2
    Конкуренты
      Конкурент 1: слабость
ВАЖНО: в текстах узлов не используй скобки, двоеточия в начале, кавычки и спецсимволы — только буквы, цифры, пробелы, дефисы. Отступы — два пробела на уровень.

5. БАНК ТЕЗИСОВ (thesisBank): 5-12 коротких продающих тезисов/хуков для слайдов воронки. Каждый — законченная мысль до 10 слов: давление на боль, обещание выгоды, снятие возражения, триггер доверия или призыв. Делай тексты эмоциональнее и «дороже», чем у конкурентов: используй их слабости.

Анализируй приложенные изображения: первое фото — наш товар (оцени, что видно и как это использовать), остальные — скриншоты карточек/инфографик конкурентов (разбери их офферы, цены, подачу).`;

type CompetitorText = {
  label: string;
  text: string;
};

/** Builds the text part of the analyze user message. */
export function buildAnalyzeUserText(input: {
  name: string;
  description?: string | null;
  contextText?: string | null;
  competitorTexts: CompetitorText[];
  screenshotCount: number;
  productPhotoCount: number;
}): string {
  const parts: string[] = [];

  parts.push(`ТОВАР: ${input.name}`);
  if (input.description) parts.push(`ОПИСАНИЕ: ${input.description}`);
  if (input.contextText) parts.push(`КОНТЕКСТ ОТ ПРОДАВЦА:\n${input.contextText}`);

  if (input.competitorTexts.length > 0) {
    parts.push("МАТЕРИАЛЫ КОНКУРЕНТОВ (скрейпинг):");
    for (const { label, text } of input.competitorTexts) {
      // ~2000 chars per source keeps the prompt focused.
      parts.push(`--- ${label} ---\n${text.slice(0, 2000)}`);
    }
  } else {
    parts.push("Скрейпленных текстов конкурентов нет.");
  }

  if (input.productPhotoCount > 0) {
    parts.push(
      input.productPhotoCount === 1
        ? "Первое приложенное изображение — фото нашего товара."
        : `Первые ${input.productPhotoCount} приложенных изображения — фото нашего товара (главное — первым).`
    );
  }
  if (input.screenshotCount > 0) {
    parts.push(
      `Далее приложено ${input.screenshotCount} скриншот(ов) карточек/инфографик конкурентов — проанализируй их офферы, подачу и визуал.`
    );
  }

  parts.push(`Проведи анализ и вызови инструмент ${ANALYZE_TOOL_NAME}.`);

  return parts.join("\n\n");
}
