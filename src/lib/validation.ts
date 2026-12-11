import { z } from "zod";

/** Validation schemas for every public API input. */

export const MAX_CHAT_MESSAGE_LENGTH = 2000;

export const chatMessageSchema = z
  .object({
    message: z
      .string()
      .transform((s) => s.replace(/\u0000/g, "").trim())
      .pipe(z.string().min(1, "Message cannot be empty.").max(MAX_CHAT_MESSAGE_LENGTH, `Message must be at most ${MAX_CHAT_MESSAGE_LENGTH} characters.`)),
  })
  .strict();

export const flagSubmissionSchema = z
  .object({
    flag: z.string().trim().min(1, "Enter a flag.").max(200, "That flag is far too long."),
  })
  .strict();

export const organizerLoginSchema = z.object({ password: z.string().min(1).max(256) }).strict();

export const organizerActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_flag"), flag: z.string().trim().min(1).max(200) }).strict(),
  z.object({ action: z.literal("reset_all") }).strict(),
  z.object({ action: z.literal("reset_participant"), participantId: z.string().uuid() }).strict(),
]);

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input.";
}
