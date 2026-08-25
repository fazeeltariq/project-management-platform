// validations/taskValidation.js

import { z } from "zod";
import mongoose from "mongoose";


const milestoneIdSchema = z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: "Invalid milestone." }
    );


const dependencyIdSchema = z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: "Invalid dependency task ID." }
    );


export const dependencyIdsSchema = z
    .array(dependencyIdSchema)
    .superRefine((dependencyIds, context) => {
        const uniqueIds = new Set(
            dependencyIds.map((dependencyId) => dependencyId.toLowerCase())
        );

        if (uniqueIds.size !== dependencyIds.length) {
            context.addIssue({
                code: "custom",
                message: "Dependency task IDs must be unique.",
            });
        }
    });


export const estimatedHoursSchema = z
    .number()
    .finite("Estimated hours must be a finite number.")
    .min(0, "Estimated hours cannot be negative.")
    .nullable();

export const createTaskSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(2, "Task title must be at least 2 characters.")
            .max(150, "Task title cannot exceed 150 characters."),

        description: z
            .string()
            .trim()
            .max(1000, "Description cannot exceed 1000 characters.")
            .optional(),

        priority: z
            .enum(["low", "medium", "high", "urgent"])
            .optional(),

        dueDate: z.coerce
            .date()
            .optional(),

        milestone: milestoneIdSchema
            .nullable()
            .optional(),

        dependsOn: dependencyIdsSchema
            .optional(),

        estimatedHours: estimatedHoursSchema
            .optional(),
    })
    .strict();



export const updateTaskSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(2)
            .max(150)
            .optional(),

        description: z
            .string()
            .trim()
            .max(1000)
            .optional(),

        priority: z
            .enum(["low", "medium", "high", "urgent"])
            .optional(),

        dueDate: z.coerce
            .date()
            .nullable()
            .optional(),

        milestone: milestoneIdSchema
            .nullable()
            .optional(),

        estimatedHours: estimatedHoursSchema
            .optional(),
    })
    .strict();


export const replaceTaskDependenciesSchema = z
    .object({
        dependsOn: dependencyIdsSchema,
    })
    .strict();
