import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toJsonField } from "@/lib/json";
import { clampSlideTitle, trimWords } from "@/lib/prompts/validate";
import type { SlideDesign } from "@/lib/canvas/types";

const ICON_HINTS = ["none", "check", "shield", "arrow", "star", "warning", "clock"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: {
    title?: string;
    subtitle?: string;
    design?: SlideDesign;
    customAssetId?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};

  if (body.title !== undefined) {
    const title = body.title.trim();
    if (!title) {
      return NextResponse.json({ error: "Заголовок не может быть пустым" }, { status: 400 });
    }
    data.title = clampSlideTitle(title);
  }

  if (body.subtitle !== undefined) {
    if (typeof body.subtitle !== "string") {
      return NextResponse.json({ error: "Некорректный подзаголовок" }, { status: 400 });
    }
    data.subtitle = body.subtitle.trim();
  }

  if (body.design !== undefined) {
    const design = body.design;
    if (
      !design ||
      typeof design.accentColor !== "string" ||
      !/^#[0-9a-fA-F]{6}$/.test(design.accentColor) ||
      (design.iconHint !== undefined && !ICON_HINTS.includes(design.iconHint)) ||
      (design.bullets !== undefined &&
        (!Array.isArray(design.bullets) || design.bullets.some((b) => typeof b !== "string")))
    ) {
      return NextResponse.json({ error: "Некорректный дизайн слайда" }, { status: 400 });
    }
    data.designJson = toJsonField({
      ...design,
      bullets: design.bullets?.map((b) => trimWords(b.trim(), 6)).filter(Boolean),
    });
  }

  if (body.customAssetId !== undefined) {
    if (body.customAssetId !== null && typeof body.customAssetId !== "string") {
      return NextResponse.json({ error: "Некорректное фото слайда" }, { status: 400 });
    }
    data.customAssetId = body.customAssetId;
  }

  try {
    const slide = await prisma.funnelSlide.update({ where: { id }, data });
    return NextResponse.json({ slide });
  } catch {
    return NextResponse.json({ error: "Слайд не найден" }, { status: 404 });
  }
}
