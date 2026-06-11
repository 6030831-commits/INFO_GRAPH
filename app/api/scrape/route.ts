import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scrapeUrl, searchAndScrape } from "@/lib/firecrawl";

export const maxDuration = 300;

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

  if (!process.env.FIRECRAWL_API_KEY) {
    return NextResponse.json(
      { error: "FIRECRAWL_API_KEY не задан в .env — скрейпинг недоступен" },
      { status: 500 }
    );
  }

  const sources = await prisma.competitorSource.findMany({
    where: {
      projectId,
      type: { in: ["url", "search_query"] },
      status: { in: ["pending", "failed"] },
    },
  });

  if (sources.length === 0) {
    return NextResponse.json({ scraped: 0, failed: 0, sources: [] });
  }

  const results = await Promise.allSettled(
    sources.map(async (source) => {
      const text =
        source.type === "url"
          ? await scrapeUrl(source.value)
          : await searchAndScrape(source.value);
      return prisma.competitorSource.update({
        where: { id: source.id },
        data: { scrapedText: text, status: "scraped" },
      });
    })
  );

  const failures: string[] = [];
  await Promise.all(
    results.map(async (result, i) => {
      if (result.status === "rejected") {
        const reason =
          result.reason instanceof Error ? result.reason.message : "Неизвестная ошибка";
        failures.push(`${sources[i].value}: ${reason}`);
        await prisma.competitorSource.update({
          where: { id: sources[i].id },
          data: { status: "failed" },
        });
      }
    })
  );

  const updated = await prisma.competitorSource.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    scraped: results.filter((r) => r.status === "fulfilled").length,
    failed: failures.length,
    failures,
    sources: updated,
  });
}
