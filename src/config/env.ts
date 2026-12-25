import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
 
  API_BEARER_TOKEN: z.string().min(24),
  MCP_BEARER_TOKEN: z.string().min(24),

  AI_BASE_URL: z.string().min(1),
  AI_API_KEY: z.string().min(1),
  AI_MODEL: z.string().default("gpt-4.1-mini"),

  AGENT_MAX_TOOL_ITERATIONS: z.coerce.number().int().positive().max(20).default(6),
  KM_DIRECTORY: z.string().default("./km"),

  PROMPT_LANGUAGE : z.enum(["th",'en']).default("th"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;
