import mongoose from "mongoose";
import { z } from "zod";


const objectIdSchema = (fieldName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${fieldName}.` }
    );


const resourceTypeSchema = z.enum([
    "equipment",
    "software_license",
    "room",
    "server",
    "device",
    "other",
]);


const availabilityStatusSchema = z.enum([
    "available",
    "maintenance",
    "unavailable",
]);


const capacitySchema = z
    .number()
    .int("Capacity must be a whole number.")
    .positive("Capacity must be greater than zero.");


const quantitySchema = z
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than zero.");


const validTimeWindow = (data) => !data.startAt || !data.endAt ||
    data.endAt.getTime() > data.startAt.getTime();


export const createSharedResourceSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Resource name must be at least 2 characters.")
            .max(100, "Resource name cannot exceed 100 characters."),
        type: resourceTypeSchema,
        description: z
            .string()
            .trim()
            .max(500, "Description cannot exceed 500 characters.")
            .optional(),
        capacity: capacitySchema.optional(),
        availabilityStatus: availabilityStatusSchema.optional(),
    })
    .strict();


export const updateSharedResourceSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Resource name must be at least 2 characters.")
            .max(100, "Resource name cannot exceed 100 characters.")
            .optional(),
        type: resourceTypeSchema.optional(),
        description: z
            .string()
            .trim()
            .max(500, "Description cannot exceed 500 characters.")
            .optional(),
        capacity: capacitySchema.optional(),
        availabilityStatus: availabilityStatusSchema.optional(),
    })
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        { message: "At least one resource field must be provided." }
    );


export const createResourceAllocationSchema = z
    .object({
        resourceId: objectIdSchema("resource"),
        taskId: objectIdSchema("task").nullable().optional(),
        quantity: quantitySchema,
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
    })
    .strict()
    .refine(validTimeWindow, {
        message: "Allocation end time must be after its start time.",
        path: ["endAt"],
    });


export const updateResourceAllocationSchema = z
    .object({
        taskId: objectIdSchema("task").nullable().optional(),
        quantity: quantitySchema.optional(),
        startAt: z.coerce.date().optional(),
        endAt: z.coerce.date().optional(),
    })
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        { message: "At least one allocation field must be provided." }
    )
    .refine(validTimeWindow, {
        message: "Allocation end time must be after its start time.",
        path: ["endAt"],
    });


export const workspaceParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
    })
    .strict();


export const workspaceResourceParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        resourceId: objectIdSchema("resourceId"),
    })
    .strict();


export const workspaceProjectParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
    })
    .strict();


export const workspaceProjectAllocationParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        projectId: objectIdSchema("projectId"),
        allocationId: objectIdSchema("allocationId"),
    })
    .strict();


export const resourceConflictReportQuerySchema = z
    .object({
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
    })
    .strict()
    .refine(validTimeWindow, {
        message: "Conflict-report end time must be after its start time.",
        path: ["endAt"],
    });


export const resourceAllocationListQuerySchema = z
    .object({
        resourceId: objectIdSchema("resource").optional(),
        taskId: objectIdSchema("task").optional(),
        startAt: z.coerce.date().optional(),
        endAt: z.coerce.date().optional(),
        conflictsOnly: z.enum(["true", "false"]).optional(),
    })
    .strict()
    .refine(validTimeWindow, {
        message: "Allocation filter end time must be after its start time.",
        path: ["endAt"],
    });
