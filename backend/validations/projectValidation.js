import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = (paramName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${paramName}.` }
    );

export const createProjectSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Project name must be at least 2 characters.")
            .max(100, "Project name cannot exceed 100 characters."),

        description: z
            .string()
            .trim()
            .max(500, "Description cannot exceed 500 characters.")
            .optional(),

        status: z
            .enum(["planning", "active", "completed"])
            .optional(),

        startDate: z.coerce.date().optional(),

        dueDate: z.coerce.date().optional(),
    })
    .strict()
    .refine(
        (data) => {
            if (!data.startDate || !data.dueDate) {
                return true;
            }

            return data.dueDate >= data.startDate;
        },
        {
            message: "Due date cannot be before start date.",
            path: ["dueDate"],
        }
    );


// projectValidation.js

export const updateProjectSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2)
            .max(100)
            .optional(),

        description: z
            .string()
            .trim()
            .max(500)
            .optional(),

        status: z
            .enum(["planning", "active", "completed"])
            .optional(),

        startDate: z.coerce.date().nullable().optional(),

        dueDate: z.coerce.date().nullable().optional(),
    })
    .strict();


export const workspaceIdParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
    })
    .strict();


export const workspaceProjectParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
    })
    .strict();


export const workspaceProjectMemberParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
        memberId: objectIdSchema("memberId"),
    })
    .strict();
