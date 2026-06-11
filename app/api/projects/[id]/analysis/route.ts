import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toJsonField } from "@/lib/json";
import { clampAdvantage, clampAudiencePortrait } from "@/lib/prompts/validate";

type SwotCompetitor = { name: string; strengths: string[]; weaknesses: string[] };

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: {
    advantages?: string[];
    audiencePortrait?: string;
    swot?: { competitors: SwotCompetitor[] };
    mermaidSource?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const existing = await prisma.analysisResult.findUnique({ where: { projectId: id } });
  if (!existing) {
    return NextResponse.json({ error: "Анализ ещё не выполнен" }, { status: 404 });
  }

  const data: Record<string, string> = {};

  if (body.advantages !== undefined) {
    if (!Array.isArray(body.advantages) || body.advantages.some((a) => typeof a !== "string")) {
      return NextResponse.json({ error: "Некорректные преимущества" }, { status: 400 });
    }
    const advantages = body.advantages.map((a) => clampAdvantage(a.trim())).filter(Boolean);
    if (advantages.length === 0) {
      return NextResponse.json({ error: "Нужно хотя бы одно преимущество" }, { status: 400 });
    }
    data.advantagesJson = toJsonField(advantages);
  }

  if (body.audiencePortrait !== undefined) {
    if (typeof body.audiencePortrait !== "string" || !body.audiencePortrait.trim()) {
      return NextResponse.json({ error: "Портрет ЦА не может быть пустым" }, { status: 400 });
    }
    data.audiencePortrait = clampAudiencePortrait(body.audiencePortrait.trim());
  }

  if (body.swot !== undefined) {
    if (
      !body.swot ||
      !Array.isArray(body.swot.competitors) ||
      body.swot.competitors.some(
        (c) =>
          typeof c?.name !== "string" ||
          !Array.isArray(c.strengths) ||
          !Array.isArray(c.weaknesses)
      )
    ) {
      return NextResponse.json({ error: "Некорректный SWOT" }, { status: 400 });
    }
    data.swotJson = toJsonField(body.swot);
  }

  if (body.mermaidSource !== undefined) {
    if (typeof body.mermaidSource !== "string") {
      return NextResponse.json({ error: "Некорректная диаграмма" }, { status: 400 });
    }
    data.mermaidSource = body.mermaidSource;
  }

  const analysis = await prisma.analysisResult.update({
    where: { projectId: id },
    data,
  });

  return NextResponse.json({ analysis });
}
