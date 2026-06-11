import { rm } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const source = await prisma.competitorSource.findUnique({ where: { id } });
  if (!source) {
    return NextResponse.json({ error: "Источник не найден" }, { status: 404 });
  }

  await prisma.competitorSource.delete({ where: { id } });

  if (source.type === "screenshot") {
    const asset = await prisma.asset.findUnique({ where: { id: source.value } });
    if (asset) {
      await prisma.asset.delete({ where: { id: asset.id } });
      const uploadsRoot = path.join(process.cwd(), "uploads");
      try {
        await rm(path.join(uploadsRoot, /*turbopackIgnore: true*/ path.relative("uploads", asset.filePath)));
      } catch {
        // file may already be missing — ignore
      }
    }
  }

  return NextResponse.json({ ok: true });
}
