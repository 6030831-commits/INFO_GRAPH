import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonField, toJsonField } from "@/lib/json";
import { callClaudeTool } from "@/lib/claude";
import {
  AD_FORMULAS,
  ADTEXT_SYSTEM_PROMPT,
  ADTEXT_TOOL_DESCRIPTION,
  ADTEXT_TOOL_NAME,
  AdTextSchema,
  buildAdTextUserText,
} from "@/lib/prompts/adtext";
import { clampChars } from "@/lib/prompts/validate";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  let body: { projectId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const { projectId } = body;
  if (!projectId) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      analysisResult: true,
      thesisItems: { orderBy: { order: "asc" } },
      competitorSources: true,
    },
  });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }
  if (!project.analysisResult) {
    return NextResponse.json({ error: "Сначала выполните анализ (Шаг 2)" }, { status: 400 });
  }

  const analysis = project.analysisResult;
  const manualKeywords = (project.keywordsText ?? "")
    .split("\n")
    .map((k) => k.trim())
    .filter(Boolean);

  const competitorTexts = project.competitorSources
    .filter((s) => s.status === "scraped" && s.scrapedText)
    .map((s) => ({
      label: s.type === "url" ? `Карточка: ${s.value}` : `Поиск: ${s.value}`,
      text: s.scrapedText as string,
    }));

  const userText = buildAdTextUserText({
    name: project.name,
    description: project.description,
    contextText: project.contextText,
    advantages: parseJsonField<string[]>(analysis.advantagesJson, []),
    audiencePortrait: analysis.audiencePortrait,
    swot: parseJsonField(analysis.swotJson, { competitors: [] }),
    theses: project.thesisItems.map((t) => t.text),
    manualKeywords,
    competitorTexts,
  });

  try {
    const { result } = await callClaudeTool({
      system: ADTEXT_SYSTEM_PROMPT,
      messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
      toolName: ADTEXT_TOOL_NAME,
      toolDescription: ADTEXT_TOOL_DESCRIPTION,
      schema: AdTextSchema,
    });

    // Each formula must appear exactly once; variant order is fixed.
    const byFormula = new Map(result.variants.map((v) => [v.formula, v]));
    if (byFormula.size !== AD_FORMULAS.length) {
      throw new Error("Claude вернул варианты не для всех 3 формул");
    }

    const data = AD_FORMULAS.map((formula, i) => {
      const variant = byFormula.get(formula)!;
      return {
        projectId,
        variant: i + 1,
        formula,
        title: clampChars(variant.title, 50),
        description: variant.description.trim(),
        keywordsJson: toJsonField(variant.keywords),
      };
    });

    await prisma.$transaction([
      prisma.adText.deleteMany({ where: { projectId } }),
      prisma.adText.createMany({ data }),
      prisma.project.update({ where: { id: projectId }, data: { status: "texts" } }),
    ]);

    const adTexts = await prisma.adText.findMany({
      where: { projectId },
      orderBy: { variant: "asc" },
    });

    return NextResponse.json({ adTexts });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка генерации текстов";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
