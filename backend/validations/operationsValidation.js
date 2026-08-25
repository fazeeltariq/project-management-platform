import mongoose from "mongoose";
import { z } from "zod";


const objectIdSchema = (fieldName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${fieldName}.` }
    );


export const operationsDashboardParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
    })
    .strict();


export const operationsDashboardQuerySchema = z
    .object({
        issueLimit: z.coerce
            .number()
            .int("issueLimit must be a whole number.")
            .min(1, "issueLimit must be at least 1.")
            .max(25, "issueLimit cannot exceed 25.")
            .default(10),
    })
    .strict();
