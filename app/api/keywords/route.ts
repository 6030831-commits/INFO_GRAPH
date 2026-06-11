import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callClaudeTool } from "@/lib/claude";
import { scrapeAvitoSearch } from "@/lib/firecrawl";
import {
  KEYWORDS_SYSTEM_PROMPT,
  KEYWORDS_TOOL_DESCRIPTION,
  KEYWORDS_TOOL_NAME,
  KeywordsSchema,
} from "@/lib/prompts/adtext";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  let body: { projectId?: string; query?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const { projectId } = body;
  const query = body.query?.trim();
  if (!projectId || !query) {
    return NextResponse.json({ error: "Укажите поисковый запрос" }, { status: 400 });
  }

  if (!process.env.FIRECRAWL_API_KEY) {
    return NextResponse.json(
      { error: "FIRECRAWL_API_KEY не задан в .env — сбор ключей недоступен" },
      { status: 500 }
    );
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  try {
    const serp = await scrapeAvitoSearch(query);

    const { result } = await callClaudeTool({
      system: KEYWORDS_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Товар: ${project.name}\nЗапрос: ${query}\n\nВыдача Авито:\n\n${serp.slice(0, 15000)}\n\nИзвлеки ключи и вызови инструмент ${KEYWORDS_TOOL_NAME}.`,
            },
          ],
        },
      ],
      toolName: KEYWORDS_TOOL_NAME,
      toolDescription: KEYWORDS_TOOL_DESCRIPTION,
      schema: KeywordsSchema,
    });

    return NextResponse.json({ keywords: result.keywords });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка сбора ключей";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
