import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const VALID_TYPES = ["url", "search_query", "screenshot"];

export async function POST(request: NextRequest) {
  let body: { projectId?: string; type?: string; value?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const { projectId, type } = body;
  const value = body.value?.trim();

  if (!projectId || !type || !value) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  if (!VALID_TYPES.includes(type)) {
    return NextResponse.json({ error: "Некорректный тип источника" }, { status: 400 });
  }
  if (type === "url") {
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
    } catch {
      return NextResponse.json({ error: "Некорректная ссылка" }, { status: 400 });
    }
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  const source = await prisma.competitorSource.create({
    data: { projectId, type, value },
  });

  return NextResponse.json({ source }, { status: 201 });
}
