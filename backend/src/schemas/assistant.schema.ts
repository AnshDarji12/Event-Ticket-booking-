import { z } from 'zod';

export const assistantChatSchema = z
  .object({
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1200)
        })
      )
      .min(1)
      .max(10)
      .refine((messages) => messages[messages.length - 1]?.role === 'user', {
        message: 'The latest message must be from the user'
      })
      .refine((messages) => messages.reduce((length, message) => length + message.content.length, 0) <= 5000, {
        message: 'Chat history must not exceed 5000 characters'
      })
  })
  .strict();

export type AssistantChatInput = z.infer<typeof assistantChatSchema>;
