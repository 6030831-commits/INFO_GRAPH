import { rm } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { isMain?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  if (body.isMain !== true) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    return NextResponse.json({ error: "Файл не найден" }, { status: 404 });
  }
  if (asset.kind !== "product_photo") {
    return NextResponse.json({ error: "Главным может быть только фото товара" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.asset.updateMany({
      where: { projectId: asset.projectId, kind: "product_photo" },
      data: { isMain: false },
    }),
    prisma.asset.update({ where: { id }, data: { isMain: true } }),
  ]);

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    return NextResponse.json({ error: "Файл не найден" }, { status: 404 });
  }

  await prisma.asset.delete({ where: { id } });

  // Если удалили главное фото товара — назначить главным самое раннее из оставшихся.
  if (asset.kind === "product_photo" && asset.isMain) {
    const next = await prisma.asset.findFirst({
      where: { projectId: asset.projectId, kind: "product_photo" },
      orderBy: { createdAt: "asc" },
    });
    if (next) {
      await prisma.asset.update({ where: { id: next.id }, data: { isMain: true } });
    }
  }

  const uploadsRoot = path.join(process.cwd(), "uploads");
  try {
    await rm(path.join(uploadsRoot, /*turbopackIgnore: true*/ path.relative("uploads", asset.filePath)));
  } catch {
    // file may already be missing — ignore
  }

  return NextResponse.json({ ok: true });
}
