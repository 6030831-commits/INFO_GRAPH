import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-6";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY не задан в .env");
  }
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

type ToolCallOptions<T> = {
  system: string;
  messages: Anthropic.MessageParam[];
  toolName: string;
  toolDescription: string;
  schema: z.ZodType<T>;
  maxTokens?: number;
};

/**
 * Calls Claude with forced tool use and validates the tool input against
 * the given zod schema. Returns the parsed result plus the raw tool input
 * (for audit storage).
 */
export async function callClaudeTool<T>({
  system,
  messages,
  toolName,
  toolDescription,
  schema,
  maxTokens = 8000,
}: ToolCallOptions<T>): Promise<{ result: T; raw: string }> {
  const anthropic = getClient();

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages,
    tools: [
      {
        name: toolName,
        description: toolDescription,
        input_schema: z.toJSONSchema(schema) as Anthropic.Tool.InputSchema,
      },
    ],
    tool_choice: { type: "tool", name: toolName },
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse) {
    throw new Error("Claude не вернул структурированный результат");
  }

  const raw = JSON.stringify(toolUse.input);
  const parsed = schema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new Error(
      `Ответ Claude не прошёл валидацию: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`
    );
  }

  return { result: parsed.data, raw };
}

const IMAGE_MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/** Builds a Claude image content block from a file buffer, or null if unsupported. */
export function imageBlock(
  buffer: Buffer,
  mimeType: string
): Anthropic.ImageBlockParam | null {
  if (!IMAGE_MEDIA_TYPES.has(mimeType)) return null;
  return {
    type: "image",
    source: {
      type: "base64",
      media_type: mimeType as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
      data: buffer.toString("base64"),
    },
  };
}
