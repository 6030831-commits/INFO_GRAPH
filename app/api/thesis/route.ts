import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  let body: { projectId?: string; text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const { projectId } = body;
  const text = body.text?.trim();
  if (!projectId || !text) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  const last = await prisma.thesisBankItem.findFirst({
    where: { projectId },
    orderBy: { order: "desc" },
  });

  const item = await prisma.thesisBankItem.create({
    data: {
      projectId,
      text,
      source: "user",
      order: (last?.order ?? -1) + 1,
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}
