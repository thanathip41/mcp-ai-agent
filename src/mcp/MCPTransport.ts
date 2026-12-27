
import {
  NodeStreamableHTTPServerTransport
} from "@modelcontextprotocol/node";

import { createMcpServer } from "./MCPServer.js";
import type { ToolRegistry } from "../core/ToolRegistry.js";
import { T } from "tspace-spear";

export class MCPTransport {
  constructor(private readonly registry: ToolRegistry) {}

  async handle(req: T.Request, res: T.Response): Promise<void> {
    const server = createMcpServer(this.registry);

    const transport = new  NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      // enableJsonResponse: true,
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

    res.http.once("close", () => {
      void cleanup();
    });

    try {

      await server.connect(transport);

      await transport.handleRequest(
        req.http,
        res.http,
        req.body,
      );

      return res.end();

    } catch (error) {

      await cleanup();

      throw error;
    }
  }
}
