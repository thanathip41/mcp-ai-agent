
/// <reference path="./types.d.ts" />

import path from "path";
import fs from "fs";
import Spear, { T } from "tspace-spear";
import { AgentManager } from "./core/AgentManager";
import { KnowledgeService } from "./services/KnowledgeService";
import { DatabaseService } from "./services/DatabaseService";
import { ToolRegistry } from "./core/ToolRegistry";
import { env } from "./config/env";
import { OpenAIProvider } from "./providers/OpenAIProvider";
import { HttpService } from "./services/HttpService";
import { ExcelExportService } from "./services/ExcelExportService";
import { OcrService } from "./services/OcrService";
import { MediaAnalysisService } from "./services/MediaAnalysisService";
import { ImageGenerationService } from "./services/ImageGenerationService";

import {
  getAuthenticatedUser,
  requireAuthPage
} from "./common/middlewares/auth.middleware"

import { errorHandler } from "./common/middlewares/error.middleware"
import { MCPTransport } from "./mcp/MCPTransport";
import { bearerAuthMCP } from "./common/middlewares/mcp.middleware";
import { PdfExportService } from "./services/PdfExportService";

const km = new KnowledgeService(path.resolve(env.KM_DIRECTORY));
const db = new DatabaseService();
const http = new HttpService([
    "api.github.com",
    "jsonplaceholder.typicode.com",
    "generativelanguage.googleapis.com"
  ],
  15000);
const excel = new ExcelExportService();
const pdf   = new PdfExportService();
const ocr = new OcrService();
const media = new MediaAnalysisService();
const imageGen = new ImageGenerationService();

const registry = new ToolRegistry(
  km,
  db,
  http,
  excel,
  pdf,
  ocr,
  media,
  imageGen
);

const provider = new OpenAIProvider(
  env.AI_BASE_URL,
  env.AI_API_KEY, 
  env.AI_MODEL, 
  env.AGENT_MAX_TOOL_ITERATIONS, 
  registry
);

media.setProvider(provider);
imageGen.setProvider(provider);

const mcp = new MCPTransport(registry);

const app = new Spear({
  logger : true,
   controllers: {
      folder: `${__dirname}/modules/*`,
      name: /controller\.(ts|js)$/i,
    }
})
.decorate({
  agent: new AgentManager(provider)
})
.cors({
  origins: [ 
    /^http:\/\/localhost:\d+$/      
  ],
  credentials: true
})
.useBodyParser()
.useCookiesParser()
.useFileUpload()
.get("/", (ctx) => {
  return ctx.res.redirect(302,'/chat')
})
.get("/chat", requireAuthPage, async (ctx) => {
  const html = await fs.promises.readFile(
    path.join(
      path.resolve(), 
      'public/agent-chat.html'
    ), 
    'utf-8'
  );
  return ctx.res.html(html);
})
.get("/login", async (ctx) => {
  if (getAuthenticatedUser(ctx.req)) {
    return ctx.res.redirect(302,"/chat");
  }
  const html = await fs.promises.readFile(
    path.join(
      path.resolve(), 
      'public/login.html'
    ), 
    'utf-8'
  );
  return ctx.res.html(html);
})
.get("/download/:id", async ({ res, params }, next) => {
  try {
    const { id } = params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        error: "Invalid file ID"
      });
    }

    const exportsDir = path.resolve("storage/exports");
    const files = await fs.promises.readdir(exportsDir);

    const filename = files.find(file => {
      return file.includes(`_${id}`);
    });

    if (!filename) {
      return res.status(404).json({
        error: "File not found"
      });
    }

    const filePath = path.join(exportsDir, filename);

    if (!filePath.startsWith(exportsDir)) {
      return res.status(403).json({
        error: "Access denied"
      });
    }

    await fs.promises.access(filePath);

    return res.serveMedia(filePath);
  } catch (error: any) {
    next(error);
  }
})

.post("/mcp", bearerAuthMCP, async ({ req , res } , next) => {
  try { 
     console.log("[MCP REQUEST]", {
      method: req.method,
      contentType: req.headers["content-type"],
      accept: req.headers.accept,
      protocolVersion: req.headers["mcp-protocol-version"],
      hasAuthorization: !!req.headers.authorization,
      body: req.body,
    });
    
     await mcp.handle(req, res); 

  } catch (error:any) { 
    console.log(error)
    return next(error); 
  }
})
.catch(errorHandler)

app.listen(8000 , ({ port , server }) =>  {
  console.log(`Server listening on : http://localhost:${port}`)
});

type AppRouter = typeof app.contract;

export { AppRouter };
export { app };
export default app;