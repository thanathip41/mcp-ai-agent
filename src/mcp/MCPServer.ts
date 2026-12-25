
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolRegistry } from "../core/ToolRegistry.js";

export function createMcpServer(registry: ToolRegistry): McpServer {
  const server = new McpServer({
    name: "ai-agent-mcp",
    version: "1.0.0",
  });

  const tools = registry.list();

  console.log(`[MCP] Registering ${tools.length} tools`);

   server.tool(
      "ping",
      {},
      async () => {
        console.log("[MCP] PING EXECUTED");

        return {
          content: [
            {
              type: "text",
              text: "PONG",
            },
          ],
        };
      },
    );

  for (const tool of tools) {
    console.log("[MCP] REGISTER:", tool.name);

    server.tool(
      tool.name,
      tool.description,
      tool.inputSchema.shape,
      async (args:any) => {
        console.log("[MCP] CALL:", tool.name, args);

        try {
          const result = await registry.execute(tool.name, args);

          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        } catch (error) {
          console.error(`[MCP] ERROR: ${tool.name}`, error);

          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text:
                  error instanceof Error
                    ? error.message
                    : String(error),
              },
            ],
          };
        }
      }
    );
  }

  return server;
}
