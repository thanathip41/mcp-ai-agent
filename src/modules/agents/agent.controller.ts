
import {
  type T,
  Controller,
  Get,
  Post,
  Delete,
  Middleware,
  ValidateDto
} from "tspace-spear";

import z from "zod";

import { requireAuthApi } from "../../common/middlewares/auth.middleware";
import { chatSchema } from "./agent.dto";
import { AgentService } from "./agent.service";

@Controller("/api/agent")
class AgentController {
  private readonly agentService = new AgentService();
 
  @Post("/chat")
  @ValidateDto(chatSchema, { adaptor: "zod" })
  @Middleware(requireAuthApi)
  async chat(
    { req, res, user, decorate }: T.Context,
    next: T.NextFunction
  ) {

    try {
      if (!user) {
        throw res.unauthorized();
      }

      const uploadedFile = (
        Array.isArray(req.files?.file)
          ? req.files.file[0]
          : req.files?.file
      ) as T.FileInput | undefined;

      const body = req.body as z.infer<typeof chatSchema>;

      const result = await this.agentService.chat(
        body,
        user,
        decorate,
        uploadedFile
      );

      return res.ok(result);
    } catch (error: any) {
      if (error.message === "FORBIDDEN_CONVERSATION") {
        throw res.status(403).json({
          error: "Forbidden: Conversation belongs to another user",
        });
      }

      throw next(error);
    }
  }

  @Get("/conversations")
  @Middleware(requireAuthApi)
  async conversations(
    { req, res, user }: T.Context,
    next: T.NextFunction
  ) {
    try {
      if (!user) {
        throw res.unauthorized();
      }

      const limit = Number(req.query.limit) || 20;

      const result = await this.agentService.getConversations(
        user.id,
        limit
      );

      return res.ok(result);
    } catch (error: any) {
      throw next(error);
    }
  }

  @Get("/conversations/:id/messages")
  @Middleware(requireAuthApi)
  async conversationMessages(
    { req, res, user }: T.Context,
    next: T.NextFunction
  ) {
    try {
      if (!user) {
        throw res.unauthorized();
      }

      const conversationId = z
        .string()
        .min(1)
        .max(36)
        .parse(req.params.id);

      const limit = Number(req.query.limit) || 30;

      const result = await this.agentService.getConversationMessages(
        user.id,
        conversationId,
        limit
      );

      return res.ok(result);
    } catch (error: any) {
      if (error.message === "CONVERSATION_NOT_FOUND") {
        throw res.notFound("Conversation not found");
      }

      throw next(error);
    }
  }

  @Delete("/conversations/:id")
  @Middleware(requireAuthApi)
  async deleteConversation(
    { req, res, user }: T.Context,
    next: T.NextFunction
  ) {
    try {
      if (!user) {
        throw res.unauthorized();
      }

      const conversationId = z
        .string()
        .min(1)
        .max(36)
        .parse(req.params.id);

      const result = await this.agentService.deleteConversation(
        user.id,
        conversationId
      );

      return res.ok(result);
    } catch (error: any) {
      if (error.message === "CONVERSATION_NOT_FOUND") {
        throw res.notFound("Conversation not found");
      }

      throw next(error);
    }
  }
}

export { AgentController };
export default AgentController;
