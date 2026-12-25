import OpenAI from "openai";
import type { ToolRegistry } from "../core/ToolRegistry";
import type { ToolCallLog } from "../types/tool";

type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;
type ChatTool = OpenAI.Chat.Completions.ChatCompletionTool;

type ZodLike = {
  _def?: {
    typeName?: string;
    shape?: (() => Record<string, unknown>) | Record<string, unknown>;
    innerType?: unknown;
    type?: unknown;
    element?: unknown;
    values?: unknown[] | Record<string, unknown>;
    value?: unknown;
  };
};

type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
};

export type ChatOptions = {
  dynamicContext?: string;
  maxToolResultChars?: number;
};

const DEFAULT_MAX_TOOL_RESULT_CHARS = 8_000;

export class OpenAIProvider {
  private readonly client: OpenAI;
  private readonly isGemini: boolean;

  private readonly schemaCache = new WeakMap<object, Record<string, unknown>>();

  constructor(
    baseURL: string,
    apiKey: string,
    private readonly model: string,
    private readonly maxIterations: number,
    private readonly registry: ToolRegistry
  ) {
    this.isGemini = /gemini/i.test(model);

    this.client = new OpenAI({
      baseURL,
      apiKey,
      timeout: 60_000 * 2,
      maxRetries: 0,
    });
  }

  async analyzeMedia(
    mediaType: "image" | "video",
    frames: { timestampSec?: number; buffer: Buffer }[],
    question?: string
  ): Promise<{ analysis: string; usage: TokenUsage }> {
    const usage: TokenUsage = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      reasoningTokens: 0,
      cachedTokens: 0,
    };

    if (frames.length === 0) {
      return { analysis: "", usage };
    }

    const promptLines =
      mediaType === "video"
        ? [
            "Analyze the following chronological video frames accurately.",
            `Frame timestamps: ${frames
              .map((f, i) => `Frame ${i + 1}: ${f.timestampSec ?? i}s`)
              .join(", ")}`,
            "Provide:",
            "1. Overall summary of the video",
            "2. Key visual events in chronological order (with timestamps)",
            "3. Visible objects, actions, or on-screen text",
            "Do not invent facts not visible in the frames.",
          ]
        : [
            "Analyze this image thoroughly and accurately.",
            "Describe visible subjects, layout, charts/data, and any readable text.",
            "Do not invent facts not visible in the image.",
          ];

    if (question?.trim()) {
      promptLines.push(`\nSpecific user focus: ${question.trim()}`);
    }

    const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
      { type: "text", text: promptLines.join("\n") },
      ...frames.map(
        (frame): OpenAI.Chat.Completions.ChatCompletionContentPart => ({
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${frame.buffer.toString("base64")}`,
            ...(!this.isGemini && { detail: "low" as const }),
          },
        })
      ),
    ];

    const response = await this.client.chat.completions.create(
      {
        model: this.model,
        messages: [{ role: "user", content }],
      },
      { timeout: 60_000 }
    );

    usage.promptTokens += response.usage?.prompt_tokens ?? 0;
    usage.completionTokens += response.usage?.completion_tokens ?? 0;
    usage.totalTokens += response.usage?.total_tokens ?? 0;
    usage.reasoningTokens +=
      response.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
    usage.cachedTokens +=
      response.usage?.prompt_tokens_details?.cached_tokens ?? 0;

    return {
      analysis: response.choices[0]?.message?.content?.trim() ?? "",
      usage,
    };
  }

  async generateImage(
    prompt: string,
    size: string = "1024x1024",
    model: string = process.env.OPENAI_IMAGE_MODEL ||
      (this.isGemini ? "imagen-3.0-generate-002" : "gpt-image-1")
  ): Promise<{ buffer: Buffer; revisedPrompt?: string }> {
    const response = await this.client.images.generate(
      {
        model,
        prompt,
        size: size as NonNullable<OpenAI.Images.ImageGenerateParams["size"]>,
        n: 1,
        ...(this.isGemini && { response_format: "b64_json" as const }),
      },
      { timeout: 60_000 }
    );

    const item = response.data?.[0];
    if (!item) {
      throw new Error("Image API returned no data");
    }

    let buffer: Buffer;
    if (item.b64_json) {
      buffer = Buffer.from(item.b64_json, "base64");
    } else if (item.url) {
      const imgRes = await fetch(item.url);
      if (!imgRes.ok) {
        throw new Error(`Failed to fetch image (${imgRes.status})`);
      }
      buffer = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error("Unsupported image response format");
    }

    return {
      buffer,
      revisedPrompt: item.revised_prompt,
    };
  }

  async chat(
    instructions: string,
    message: string,
    history: ChatMessage[] = [],
    allowedTools?: string[],
    options?: ChatOptions
  ) {
    
    const maxToolResultChars =
      options?.maxToolResultChars ?? DEFAULT_MAX_TOOL_RESULT_CHARS;

    const available = [...this.registry.list(allowedTools)].sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    const toolCalls: ToolCallLog[] = [];

    const usage: TokenUsage = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      reasoningTokens: 0,
      cachedTokens: 0,
    };

    const tools: ChatTool[] = available.map((tool) => {
      const schema = tool.inputSchema as object;

      let parameters = this.schemaCache.get(schema);
      
      if (!parameters) {
        parameters = this.toJsonSchema(schema);
        this.schemaCache.set(schema, parameters);
      }

      const compactDescription = tool.description
        ? tool.description.replace(/\s+/g, " ").trim()
        : undefined;

      return {
        type: "function",
        function: {
          name: tool.name,
          ...(compactDescription && { description: compactDescription }),
          parameters,
        },
      };
    });

    const userContent = options?.dynamicContext?.trim()
      ? `[Context]\n${options.dynamicContext.trim()}\n\n[User]\n${message}`
      : message;

    const messages: ChatMessage[] = [
      {
        role: "system",
        content: instructions.trim(),
      },
      ...history,
      {
        role: "user",
        content: userContent,
      },
    ];

    let responseId = "";

    for (let i = 0; i <= this.maxIterations; i++) {
      const requestStartedAt = performance.now();

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages,
        ...(tools.length > 0 && {
          tools,
          tool_choice: "auto" as const,
        }),
        // Gemini OpenAI-compatible endpoints may not support this.
        // ...(!this.isGemini && {
        //   reasoning_effort: "medium" as const,
        // }),
      });

      const requestTimeMs = Math.round(performance.now() - requestStartedAt);
      responseId = response.id;

      const reqPromptTokens = response.usage?.prompt_tokens ?? 0;
      const reqCachedTokens =
        response.usage?.prompt_tokens_details?.cached_tokens ?? 0;

      usage.promptTokens += reqPromptTokens;
      usage.completionTokens += response.usage?.completion_tokens ?? 0;
      usage.totalTokens += response.usage?.total_tokens ?? 0;
      usage.reasoningTokens +=
        response.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
      usage.cachedTokens += reqCachedTokens;

      const assistantMessage = response.choices[0]?.message;

      if (!assistantMessage) {
        throw new Error("OpenAI returned an empty response");
      }

      const calls = assistantMessage.tool_calls ?? [];

      if (calls.length === 0) {
       
        return {
          message: assistantMessage.content ?? "",
          toolCalls,
          responseId,
          usage,
        };
      }

      if (i === this.maxIterations) {
        throw new Error("Agent reached the maximum tool-call iteration limit");
      }

      messages.push(assistantMessage);

      const executionStartedAt = performance.now();

      const results = await Promise.all(
        calls.map(async (call) => {
          if (call.type !== "function") {
            return null;
          }

          const name = call.function.name;

          try {
            const args = JSON.parse(call.function.arguments) as unknown;
            const result = await this.registry.execute(name, args);

            toolCalls.push({
              name,
              status: "success",
            });

            return {
              role: "tool" as const,
              tool_call_id: call.id,
              content: this.serializeToolResult(result, maxToolResultChars),
            };
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Tool execution failed";

            toolCalls.push({
              name,
              status: "error",
            });

            console.error(`[Tool Error] ${name}:`, error);

            return {
              role: "tool" as const,
              tool_call_id: call.id,
              content: JSON.stringify({ error: errorMessage }),
            };
          }
        })
      );

      for (const result of results) {
        if (result) {
          messages.push(result);
        }
      }
    }

    throw new Error("Agent reached the maximum tool-call iteration limit");
  }


  private serializeToolResult(result: unknown, maxChars: number): string {
    const serialized = JSON.stringify(result) ?? "null";
    if (serialized.length <= maxChars) {
      return serialized;
    }

    return `${serialized.slice(0, maxChars)}... [truncated ${
      serialized.length - maxChars
    } chars]`;
  }

  private toJsonSchema(schema: unknown): Record<string, unknown> {
    const zod = schema as ZodLike;
    const def = zod?._def;

    if (!def) {
      return {
        type: "object",
        properties: {},
      };
    }

    switch (def.typeName) {
      case "ZodString":
        return { type: "string" };

      case "ZodNumber":
        return { type: "number" };

      case "ZodBoolean":
        return { type: "boolean" };

      case "ZodNull":
        return { type: "null" };

      case "ZodArray":
        return {
          type: "array",
          items: this.toJsonSchema(def.type ?? def.element),
        };

      case "ZodEnum":
        return {
          type: "string",
          enum: Array.isArray(def.values) ? def.values : [],
        };

      case "ZodNativeEnum": {
        const rawValues = def.values
          ? Object.values(def.values as Record<string, unknown>)
          : [];

        return {
          type: ["string", "number"],
          enum: rawValues.filter(
            (value) => typeof value === "string" || typeof value === "number"
          ),
        };
      }

      case "ZodLiteral":
        return { const: def.value };

      case "ZodOptional":
      case "ZodDefault":
      case "ZodCatch":
      case "ZodBranded":
      case "ZodEffects":
        return this.toJsonSchema(def.innerType ?? def.type);

      case "ZodNullable":
        return {
          anyOf: [this.toJsonSchema(def.innerType), { type: "null" }],
        };

      case "ZodObject": {
        const shape =
          typeof def.shape === "function" ? def.shape() : def.shape ?? {};

        const properties: Record<string, unknown> = {};
        const required: string[] = [];

        for (const [key, value] of Object.entries(shape)) {
          const child = value as ZodLike;
          const childType = child._def?.typeName;

          properties[key] = this.toJsonSchema(value);

          if (childType !== "ZodOptional" && childType !== "ZodDefault") {
            required.push(key);
          }
        }

        return {
          type: "object",
          properties,
          ...(required.length > 0 && { required }),
        };
      }

      default:
        return {};
    }
  }
}
