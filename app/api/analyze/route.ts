import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { toJsonField } from "@/lib/json";
import { callClaudeTool, imageBlock } from "@/lib/claude";
import {
  ANALYZE_SYSTEM_PROMPT,
  ANALYZE_TOOL_DESCRIPTION,
  ANALYZE_TOOL_NAME,
  AnalysisSchema,
  buildAnalyzeUserText,
} from "@/lib/prompts/analyze";
import { clampAdvantage, clampAudiencePortrait } from "@/lib/prompts/validate";

export const maxDuration = 300;

async function readUploadedFile(filePath: string): Promise<Buffer | null> {
  const uploadsRoot = path.join(process.cwd(), "uploads");
  try {
    return await readFile(
      path.join(uploadsRoot, /*turbopackIgnore: true*/ path.relative("uploads", filePath))
    );
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let body: { projectId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const { projectId } = body;
  if (!projectId) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { assets: true, competitorSources: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  // Text inputs: scraped competitor materials.
  const competitorTexts = project.competitorSources
    .filter((s) => s.status === "scraped" && s.scrapedText)
    .map((s) => ({
      label: s.type === "url" ? `Карточка: ${s.value}` : `Поиск: ${s.value}`,
      text: s.scrapedText as string,
    }));

  // Image inputs: product photos first (main leading), then competitor screenshots.
  const productPhotos = project.assets
    .filter((a) => a.kind === "product_photo")
    .sort((a, b) => Number(b.isMain) - Number(a.isMain));
  const screenshots = project.assets.filter((a) => a.kind === "competitor_screenshot");

  const imageBlocks: Anthropic.ImageBlockParam[] = [];
  let productPhotoCount = 0;
  for (const photo of productPhotos) {
    const buffer = await readUploadedFile(photo.filePath);
    const block = buffer && imageBlock(buffer, photo.mimeType);
    if (block) {
      imageBlocks.push(block);
      productPhotoCount += 1;
    }
  }
  let screenshotCount = 0;
  for (const screenshot of screenshots) {
    const buffer = await readUploadedFile(screenshot.filePath);
    const block = buffer && imageBlock(buffer, screenshot.mimeType);
    if (block) {
      imageBlocks.push(block);
      screenshotCount += 1;
    }
  }

  const userText = buildAnalyzeUserText({
    name: project.name,
    description: project.description,
    contextText: project.contextText,
    competitorTexts,
    screenshotCount,
    productPhotoCount,
  });

  try {
    const { result, raw } = await callClaudeTool({
      system: ANALYZE_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: userText }, ...imageBlocks],
        },
      ],
      toolName: ANALYZE_TOOL_NAME,
      toolDescription: ANALYZE_TOOL_DESCRIPTION,
      schema: AnalysisSchema,
    });

    const advantages = result.advantages.map(clampAdvantage);
    const audiencePortrait = clampAudiencePortrait(result.audiencePortrait);

    const [analysis] = await prisma.$transaction([
      prisma.analysisResult.upsert({
        where: { projectId },
        create: {
          projectId,
          advantagesJson: toJsonField(advantages),
          audiencePortrait,
          swotJson: toJsonField(result.swot),
          mermaidSource: result.mermaidSource,
          rawResponse: raw,
        },
        update: {
          advantagesJson: toJsonField(advantages),
          audiencePortrait,
          swotJson: toJsonField(result.swot),
          mermaidSource: result.mermaidSource,
          rawResponse: raw,
        },
      }),
      // Re-running the analysis replaces AI theses but keeps user-added ones.
      prisma.thesisBankItem.deleteMany({ where: { projectId, source: "ai" } }),
      prisma.thesisBankItem.createMany({
        data: result.thesisBank.map((text, i) => ({
          projectId,
          text,
          source: "ai",
          order: i,
        })),
      }),
      prisma.project.update({
        where: { id: projectId },
        data: { status: "analysis" },
      }),
    ]);

    return NextResponse.json({ analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка анализа";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
