import mongoose from "mongoose";
import { z } from "zod";


const objectIdSchema = (fieldName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${fieldName}.` }
    );


const templateStepSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(2, "Step title must be at least 2 characters.")
            .max(150, "Step title cannot exceed 150 characters."),
        description: z
            .string()
            .trim()
            .max(1000, "Step description cannot exceed 1000 characters.")
            .optional(),
        dueAfterDays: z
            .number()
            .int("Relative deadline must be a whole number of days.")
            .positive("Relative deadline must be at least one day."),
        responsibleParty: z
            .enum(["member", "supervisor"])
            .optional(),
    })
    .strict();


const templateStepsSchema = z
    .array(templateStepSchema)
    .min(1, "An onboarding template must contain at least one step.")
    .max(50, "An onboarding template cannot contain more than 50 steps.");


export const createOnboardingTemplateSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Template name must be at least 2 characters.")
            .max(100, "Template name cannot exceed 100 characters."),
        description: z
            .string()
            .trim()
            .max(500, "Template description cannot exceed 500 characters.")
            .optional(),
        steps: templateStepsSchema,
    })
    .strict();


export const updateOnboardingTemplateSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Template name must be at least 2 characters.")
            .max(100, "Template name cannot exceed 100 characters.")
            .optional(),
        description: z
            .string()
            .trim()
            .max(500, "Template description cannot exceed 500 characters.")
            .optional(),
        steps: templateStepsSchema.optional(),
    })
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        { message: "At least one template field must be provided." }
    );


export const createOnboardingProcessSchema = z
    .object({
        membershipId: objectIdSchema("membership"),
        supervisorId: objectIdSchema("supervisor").nullable().optional(),
    })
    .strict();


export const updateOnboardingSupervisorSchema = z
    .object({
        supervisorId: objectIdSchema("supervisor").nullable(),
    })
    .strict();


export const updateOnboardingStepStatusSchema = z
    .object({
        status: z.enum(["completed", "pending"]),
    })
    .strict();


export const onboardingProcessListQuerySchema = z
    .object({
        status: z.enum(["in_progress", "overdue", "completed"]).optional(),
        memberId: objectIdSchema("member").optional(),
        supervisorId: objectIdSchema("supervisor").optional(),
    })
    .strict();


export const workspaceOnboardingParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
    })
    .strict();


export const workspaceOnboardingTemplateParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        templateId: objectIdSchema("templateId"),
    })
    .strict();


export const workspaceOnboardingProcessParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        processId: objectIdSchema("processId"),
    })
    .strict();


export const workspaceOnboardingStepParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        processId: objectIdSchema("processId"),
        stepId: objectIdSchema("stepId"),
    })
    .strict();
