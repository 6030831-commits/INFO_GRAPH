import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clampChars } from "@/lib/prompts/validate";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { title?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data: Record<string, string> = {};

  if (body.title !== undefined) {
    const title = body.title.trim();
    if (!title) {
      return NextResponse.json({ error: "Заголовок не может быть пустым" }, { status: 400 });
    }
    data.title = clampChars(title, 50);
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || !body.description.trim()) {
      return NextResponse.json({ error: "Описание не может быть пустым" }, { status: 400 });
    }
    data.description = body.description.trim();
  }

  try {
    const adText = await prisma.adText.update({ where: { id }, data });
    return NextResponse.json({ adText });
  } catch {
    return NextResponse.json({ error: "Текст не найден" }, { status: 404 });
  }
}
