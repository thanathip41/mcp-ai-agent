import z from "zod";

export const chatSchema = z.object({
    agentId: z.string().default("default"),
    conversationId: z.string().min(1).max(36),
    message: z.string().default(""),
    editMessageId: z.coerce.number().int().positive().optional(),
})