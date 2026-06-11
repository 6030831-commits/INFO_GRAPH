import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { text?: string; order?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (body.text !== undefined) {
    const text = body.text.trim();
    if (!text) {
      return NextResponse.json({ error: "Текст тезиса не может быть пустым" }, { status: 400 });
    }
    data.text = text;
  }
  if (body.order !== undefined) {
    if (typeof body.order !== "number" || !Number.isInteger(body.order)) {
      return NextResponse.json({ error: "Некорректный порядок" }, { status: 400 });
    }
    data.order = body.order;
  }

  try {
    const item = await prisma.thesisBankItem.update({ where: { id }, data });
    return NextResponse.json({ item });
  } catch {
    return NextResponse.json({ error: "Тезис не найден" }, { status: 404 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await prisma.thesisBankItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Тезис не найден" }, { status: 404 });
  }
}
