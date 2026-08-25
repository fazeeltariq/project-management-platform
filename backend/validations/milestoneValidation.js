import mongoose from "mongoose";
import { z } from "zod";


const objectIdSchema = (fieldName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${fieldName}.` }
    );


export const createMilestoneSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(2, "Milestone title must be at least 2 characters.")
            .max(150, "Milestone title cannot exceed 150 characters."),

        description: z
            .string()
            .trim()
            .max(1000, "Description cannot exceed 1000 characters.")
            .optional(),

        dueDate: z.coerce.date(),

        owner: objectIdSchema("owner")
            .nullable()
            .optional(),
    })
    .strict();


export const updateMilestoneSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(2, "Milestone title must be at least 2 characters.")
            .max(150, "Milestone title cannot exceed 150 characters.")
            .optional(),

        description: z
            .string()
            .trim()
            .max(1000, "Description cannot exceed 1000 characters.")
            .optional(),

        dueDate: z.coerce.date().optional(),

        owner: objectIdSchema("owner")
            .nullable()
            .optional(),
    })
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        { message: "At least one milestone field must be provided." }
    );


export const updateMilestoneStatusSchema = z
    .object({
        status: z.enum(["planned", "in_progress", "completed"]),
    })
    .strict();


export const workspaceProjectParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
    })
    .strict();


export const workspaceProjectMilestoneParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
        milestoneId: objectIdSchema("milestoneId"),
    })
    .strict();
