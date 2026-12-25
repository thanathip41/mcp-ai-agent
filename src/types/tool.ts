import type { z } from "zod";

export interface ToolDefinition<T = unknown> {
  name: string;
  description: string;
  inputSchema: z.ZodType<T>;
  execute(input: T): Promise<unknown>;
}
export interface ToolCallLog { name: string; status: "success" | "error"; }
