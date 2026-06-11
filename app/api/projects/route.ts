import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ projects });
}

export async function POST(request: NextRequest) {
  let body: { name?: string; description?: string; contextText?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const name = (body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Название проекта обязательно" }, { status: 400 });
  }

  const project = await prisma.project.create({
    data: {
      name,
      description: body.description?.trim() || null,
      contextText: body.contextText?.trim() || null,
    },
  });

  return NextResponse.json({ project }, { status: 201 });
}
