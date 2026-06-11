import { NextRequest, NextResponse } from "next/server";
import { rm } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES = ["input", "analysis", "funnel", "export", "texts"];

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      assets: true,
      competitorSources: true,
      analysisResult: true,
      thesisItems: { orderBy: { order: "asc" } },
      slides: { orderBy: { position: "asc" } },
      adTexts: { orderBy: { variant: "asc" } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: {
    name?: string;
    description?: string;
    contextText?: string;
    keywordsText?: string;
    status?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) {
    const name = body.name.trim();
    if (!name) {
      return NextResponse.json({ error: "Название проекта обязательно" }, { status: 400 });
    }
    data.name = name;
  }
  if (body.description !== undefined) data.description = body.description.trim() || null;
  if (body.contextText !== undefined) data.contextText = body.contextText.trim() || null;
  if (body.keywordsText !== undefined) data.keywordsText = body.keywordsText.trim() || null;
  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "Некорректный статус" }, { status: 400 });
    }
    data.status = body.status;
  }

  try {
    const project = await prisma.project.update({ where: { id }, data });
    return NextResponse.json({ project });
  } catch {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { assets: true },
  });

  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  await prisma.project.delete({ where: { id } });

  const uploadsRoot = path.join(process.cwd(), "uploads");
  await Promise.all(
    project.assets.map(async (asset) => {
      try {
        await rm(path.join(uploadsRoot, /*turbopackIgnore: true*/ path.relative("uploads", asset.filePath)));
      } catch {
        // file may already be missing — ignore
      }
    })
  );

  return NextResponse.json({ ok: true });
}
