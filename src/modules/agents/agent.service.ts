
import { type T } from "tspace-spear";
import { type T as TS } from "tspace-mysql";
import z from "zod";

import { Conversation } from "../../models/Conversation";
import { Message } from "../../models/Message";
import { User } from "../../models/User";
import { chatSchema } from "./agent.dto";

type ChatInput = z.infer<typeof chatSchema>;

type ChatResult = {
  conversationId: string;
  userMessageId: number;
  assistantMessageId: number;
  message: string;
  toolCalls: any[];
  usage: any;
};

export class AgentService {
  private readonly historyLimit = 20;

  async chat(
    input: ChatInput,
    user: NonNullable<T.Context["user"]>,
    decorate: T.Context["decorate"],
    uploadedFile?: T.FileInput
  ): Promise<ChatResult> {
    const { agentId, conversationId, message, editMessageId } = input;

    const prompt = this.buildPrompt(message, uploadedFile);

    const conversationTitle = (
      message || uploadedFile?.name || "New chat"
    ).substring(0, 255);

    const conversation = await this.getOrCreateConversation(
      conversationId,
      user.id,
      conversationTitle
    );

    // Remove messages from the edited message onward.
    if (editMessageId) {
      await new Message()
        .where("conversation_id", conversation.id)
        .where("id", ">=", editMessageId)
        .delete();
    }

    const history = await this.getHistory(conversation.id);

    const storedUserMessage = uploadedFile
      ? [message.trim(), `[Uploaded file: ${uploadedFile.name}]`]
          .filter(Boolean)
          .join("\n")
      : message;

    const userMessage = await new Message()
      .create({
        conversation_id: conversation.id,
        role: "user",
        content: storedUserMessage,
      })
      .save();

    const userContext = await this.getUserContext(user.id);

    try {
      const result = await decorate.agent.chat(
        agentId,
        prompt,
        history,
        userContext
      );

      const assistantMessage = await new Message()
        .create({
          conversation_id: conversation.id,
          role: "assistant",
          content: result.message,
          tool_calls: JSON.stringify(result.toolCalls ?? []),
          token_usage: JSON.stringify(result.usage ?? {}),
        })
        .save();

      await this.updateConversation(
        conversation.id,
        user.id,
        conversationTitle,
        Boolean(editMessageId && history.length === 0)
      );

      return {
        conversationId,
        userMessageId: userMessage.insertId,
        assistantMessageId: assistantMessage.insertId,
        message: result.message,
        toolCalls: result.toolCalls ?? [],
        usage: result.usage ?? {},
      };
    } finally {
      if (uploadedFile) {
        await uploadedFile.remove();
      }
    }
  }

  private buildPrompt(
    message: string,
    uploadedFile?: T.FileInput
  ): string {
    if (!uploadedFile) {
      return message;
    }

    const userQuestion =
      message.trim() ||
      "Please analyze this uploaded file and summarize its contents.";

    
    return [
      "The user uploaded a file. Use the appropriate tool to inspect it before answering:",
      "- Use `analyze_media` for videos (visual analysis, scenes, charts, objects, or videos without text).",
      "- Use `ocr_extract_text` for PDFs, scanned documents, and images when exact text extraction is needed.",
      "- If OCR results are unclear, incomplete, or unreadable, use `analyze_media` to visually inspect the original image.",
      "- Never guess or fabricate unreadable content. Mark uncertain text as `[Unclear]`.",
      "",
      `File name: ${uploadedFile.name}`,
      `MIME type: ${uploadedFile.mimetype}`,
      `File path: ${uploadedFile.tempFilePath}`,
      "",
      `User request: ${userQuestion}`,
    ].join("\n");

  }

  private async getOrCreateConversation(
    conversationId: string,
    userId: number,
    title: string
  ) {
    const existing = await new Conversation()
      .select("id", "user_id")
      .where("uuid", conversationId)
      .findOne();

    if (existing) {
      if (String(existing.user_id) !== String(userId)) {
        throw new Error("FORBIDDEN_CONVERSATION");
      }

      return existing;
    }

    return await new Conversation()
      .create({
        uuid: conversationId,
        user_id: userId,
        title,
      })
      .save();
  }

  private async getHistory(conversationId: number) {
    const rows = await new Message()
      .select("role", "content")
      .where("conversation_id", conversationId)
      .whereIn("role", ["assistant", "user"])
      .limit(this.historyLimit)
      .orderBy("id", "DESC")
      .findMany();

    return rows.reverse().map((row: any) => ({
      role: row.role,
      content: row.content ?? "",
    }));
  }

  private async getUserContext(userId: number) {
    return await new User()
      .select(
        "id",
        "username",
        "first_name",
        "last_name",
        "department",
        "company",
        "position"
      )
      .where("id", userId)
      .findOne();
  }

  private async updateConversation(
    conversationId: number,
    userId: number,
    title: string,
    updateTitle: boolean
  ) {

    const payload: TS.UpdateInput<
        'updated_at' | 'title',
        Conversation
    > = {
      updated_at: new Date(),
    };

    if (updateTitle) {
      payload.title = title;
    }

    await new Conversation()
      .update(payload)
      .where("id", conversationId)
      .where("user_id", userId)
      .void()
      .save();
  }

  async getConversations(userId: number, limit = 20) {
    const items = await new Conversation()
      .select("id", "uuid", "title", "created_at", "updated_at")
      .where("user_id", userId)
      .orderBy("updated_at", "DESC")
      .limit(Math.min(Math.max(limit, 1), 50))
      .findMany();

    return { items };
  }

  async getConversationMessages(
    userId: number,
    conversationId: string,
    limit = 30
  ) {
    const conversation = await new Conversation()
      .select("id")
      .where("user_id", userId)
      .where("uuid", conversationId)
      .findOne();

    if (!conversation) {
      throw new Error("CONVERSATION_NOT_FOUND");
    }

    const rows = await new Message()
      .select(
        "id",
        "role",
        "content",
        "tool_calls",
        "token_usage",
        "created_at"
      )
      .where("conversation_id", conversation.id)
      .orderBy("id", "ASC")
      .limit(Math.min(Math.max(limit, 1), 100))
      .findMany();

    return {
      conversationId,
      items: rows.map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        toolCalls: row.tool_calls,
        usage: row.token_usage,
        createdAt: row.created_at,
      })),
    };
  }

  async deleteConversation(
    userId: number,
    conversationId: string
  ) {
    const conversation = await new Conversation()
      .where("uuid", conversationId)
      .where("user_id", userId)
      .findOne();

    if (!conversation) {
      throw new Error("CONVERSATION_NOT_FOUND");
    }

    await new Message()
      .where("conversation_id", conversation.id)
      .delete();

    await new Conversation()
      .where("id", conversation.id)
      .where("user_id", userId)
      .delete();

    return {
      deleted: true,
      conversationId,
    };
  }
}
