
import {
  StreamableHTTPServerTransport,
} from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { createMcpServer } from "./MCPServer.js";
import type { ToolRegistry } from "../core/ToolRegistry.js";
import { T } from "tspace-spear";

export class MCPTransport {
  constructor(private readonly registry: ToolRegistry) {}

  async handle(req: T.Request, res: T.Response): Promise<void> {
    const server = createMcpServer(this.registry);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    let cleaned = false;

    const cleanup = async () => {
      if (cleaned) return;
      cleaned = true;

      try {
        await server.close();
      } catch (error) {
        console.error("[MCP] Server cleanup error:", error);
      }
    };

    // Only clean up when the underlying connection is actually closed.
    res.http.once("close", () => {
      void cleanup();
    });

    try {
      await server.connect(transport);

      console.log("[MCP] Request:", req.body?.method);

      await transport.handleRequest(
        req.http,
        res.http,
        req.body,
      );

    } catch (error) {
      console.error("[MCP] Transport error:", error);

      if (!res.http.headersSent && !res.http.writableEnded) {
        res.http.writeHead(500, {
          "Content-Type": "application/json",
        });

        res.http.end(JSON.stringify({
          error: "MCP transport error",
        }));
      }

      await cleanup();
    }
  }
}
