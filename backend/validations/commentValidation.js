import { z } from "zod";

export const createCommentSchema = z
    .object({
        content: z
            .string()
            .trim()
            .min(1, "Comment cannot be empty.")
            .max(500, "Comment cannot exceed 500 characters."),

        replyTo: z
            .string()
            .trim()
            .optional(),
    })
    .strict();


export const updateCommentSchema = z
    .object({
        content: z
            .string()
            .trim()
            .min(1, "Comment cannot be empty.")
            .max(2000, "Comment cannot exceed 2000 characters."),
    })
    .strict();