const FIRECRAWL_BASE = "https://api.firecrawl.dev/v1";

// Firecrawl can be slow on heavy pages; per-request budget below route timeout.
const REQUEST_TIMEOUT_MS = 90_000;
// Cap stored markdown — analysis prompt trims further, no need to keep megabytes.
const MAX_TEXT_LENGTH = 20_000;

function apiKey(): string {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) {
    throw new Error("FIRECRAWL_API_KEY не задан в .env");
  }
  return key;
}

async function firecrawlPost(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${FIRECRAWL_BASE}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await res.json().catch(() => null)) as
    | { success?: boolean; error?: string }
    | null;
  if (!res.ok || !data || data.success === false) {
    throw new Error(data?.error || `Firecrawl: HTTP ${res.status}`);
  }
  return data;
}

function clip(text: string): string {
  return text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH) : text;
}

/** Scrapes a single URL into markdown. */
export async function scrapeUrl(url: string): Promise<string> {
  const data = (await firecrawlPost("/scrape", {
    url,
    formats: ["markdown"],
    onlyMainContent: true,
  })) as { data?: { markdown?: string; metadata?: { title?: string } } };

  const markdown = data.data?.markdown?.trim();
  if (!markdown) {
    throw new Error("Firecrawl вернул пустой контент");
  }
  const title = data.data?.metadata?.title;
  return clip((title ? `# ${title}\n\n` : "") + markdown);
}

/**
 * Scrapes the Avito search results page for a query (competitor titles for
 * keyword harvesting). Falls back to a regular web search scoped to Avito
 * if the direct scrape is blocked or empty.
 */
export async function scrapeAvitoSearch(query: string): Promise<string> {
  const url = `https://www.avito.ru/all?q=${encodeURIComponent(query)}`;
  try {
    return await scrapeUrl(url);
  } catch {
    return searchAndScrape(`авито ${query}`, 3);
  }
}

/**
 * Searches the web and scrapes top results.
 * Returns a single combined markdown document with source URLs.
 */
export async function searchAndScrape(query: string, limit = 3): Promise<string> {
  const data = (await firecrawlPost("/search", {
    query,
    limit,
    scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
  })) as {
    data?: Array<{
      url?: string;
      title?: string;
      description?: string;
      markdown?: string;
    }>;
  };

  const results = (data.data ?? []).filter(
    (r) => r.markdown?.trim() || r.description?.trim()
  );
  if (results.length === 0) {
    throw new Error("Поиск не дал результатов");
  }

  const combined = results
    .map((r, i) => {
      const header = `## Результат ${i + 1}: ${r.title ?? "без названия"}\nИсточник: ${r.url ?? "неизвестен"}`;
      const body = r.markdown?.trim() || r.description?.trim() || "";
      // Per-result budget keeps the combined document within the overall cap.
      const perResult = Math.floor(MAX_TEXT_LENGTH / results.length) - header.length - 10;
      return `${header}\n\n${body.slice(0, Math.max(perResult, 500))}`;
    })
    .join("\n\n---\n\n");

  return clip(combined);
}
