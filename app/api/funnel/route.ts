import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonField, toJsonField } from "@/lib/json";
import { callClaudeTool } from "@/lib/claude";
import {
  FUNNEL_SYSTEM_PROMPT,
  FUNNEL_TOOL_DESCRIPTION,
  FUNNEL_TOOL_NAME,
  FunnelSchema,
  buildFunnelUserText,
} from "@/lib/prompts/funnel";
import { clampSlideTitle, trimWords } from "@/lib/prompts/validate";
import { SLIDE_ROLES } from "@/lib/canvas/types";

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
    },
  });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }
  if (!project.analysisResult) {
    return NextResponse.json({ error: "Сначала выполните анализ (Шаг 2)" }, { status: 400 });
  }

  const analysis = project.analysisResult;
  const userText = buildFunnelUserText({
    name: project.name,
    description: project.description,
    contextText: project.contextText,
    advantages: parseJsonField<string[]>(analysis.advantagesJson, []),
    audiencePortrait: analysis.audiencePortrait,
    swot: parseJsonField(analysis.swotJson, { competitors: [] }),
    theses: project.thesisItems.map((t) => t.text),
  });

  try {
    const { result } = await callClaudeTool({
      system: FUNNEL_SYSTEM_PROMPT,
      messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
      toolName: FUNNEL_TOOL_NAME,
      toolDescription: FUNNEL_TOOL_DESCRIPTION,
      schema: FunnelSchema,
    });

    // Each of the 6 roles must appear exactly once; order is fixed by SLIDE_ROLES.
    const byRole = new Map(result.slides.map((s) => [s.role, s]));
    if (byRole.size !== SLIDE_ROLES.length) {
      throw new Error("Claude вернул слайды не для всех 6 ролей");
    }

    const slidesData = SLIDE_ROLES.map((role, i) => {
      const slide = byRole.get(role)!;
      return {
        projectId,
        role,
        position: i + 1,
        title: clampSlideTitle(slide.title),
        subtitle: slide.subtitle,
        designJson: toJsonField({
          ...slide.design,
          bullets: slide.design.bullets?.map((b) => trimWords(b, 6)),
        }),
      };
    });

    await prisma.$transaction([
      // Regeneration replaces the whole funnel (custom photos are kept as assets).
      prisma.funnelSlide.deleteMany({ where: { projectId } }),
      prisma.funnelSlide.createMany({ data: slidesData }),
      prisma.project.update({ where: { id: projectId }, data: { status: "funnel" } }),
    ]);

    const slides = await prisma.funnelSlide.findMany({
      where: { projectId },
      orderBy: { position: "asc" },
    });

    return NextResponse.json({ slides });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка генерации воронки";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
