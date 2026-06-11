import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { imageSize } from "image-size";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const KIND_DIRS: Record<string, string> = {
  product_photo: "products",
  slide_custom_photo: "products",
  competitor_screenshot: "competitors",
  export_png: "exports",
};

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");
  const projectId = formData.get("projectId");
  const kind = formData.get("kind");
  const slideRole = formData.get("slideRole");

  if (!(file instanceof File) || typeof projectId !== "string" || typeof kind !== "string") {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  if (!(kind in KIND_DIRS)) {
    return NextResponse.json({ error: "Некорректный тип файла" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const filename = `${randomUUID()}.${ext}`;
  const dir = KIND_DIRS[kind];

  const uploadsRoot = path.join(process.cwd(), "uploads");
  const absoluteDir = path.join(uploadsRoot, dir, projectId);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(path.join(absoluteDir, filename), buffer);

  let width: number | undefined;
  let height: number | undefined;
  try {
    const dimensions = imageSize(buffer);
    width = dimensions.width;
    height = dimensions.height;
  } catch {
    // not an image or unsupported format — width/height stay undefined
  }

  // Первое фото товара автоматически становится главным.
  let isMain = false;
  if (kind === "product_photo") {
    const existingMain = await prisma.asset.findFirst({
      where: { projectId, kind: "product_photo" },
    });
    isMain = !existingMain;
  }

  const asset = await prisma.asset.create({
    data: {
      projectId,
      kind,
      filePath: `uploads/${dir}/${projectId}/${filename}`,
      mimeType: file.type || "application/octet-stream",
      width,
      height,
      slideRole: typeof slideRole === "string" && slideRole ? slideRole : null,
      isMain,
    },
  });

  return NextResponse.json({ asset }, { status: 201 });
}
