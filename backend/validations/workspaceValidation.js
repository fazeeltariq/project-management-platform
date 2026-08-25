// validations/workspaceValidation.js

import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = (paramName) => z
    .string()
    .refine(
        (value) => mongoose.Types.ObjectId.isValid(value),
        { message: `Invalid ${paramName}.` }
    );

const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .email("Invalid email address.");

export const createWorkspaceSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Workspace name must be at least 2 characters.")
            .max(80, "Workspace name cannot exceed 80 characters."),

        description: z
            .string()
            .trim()
            .max(300, "Description cannot exceed 300 characters.")
            .optional(),
    })
    .strict();


export const inviteWorkspaceSchema = z
    .object({
        email: emailSchema,

        role: z.enum(
            ["admin", "member", "viewer"],
            {
                message: "Role must be admin, member, or viewer.",
            }
        ),
    })
    .strict();


export const updateWorkspaceRoleSchema = z
    .object({
        newRole: z.enum(
            ["admin", "member", "viewer"],
            {
                message: "Role must be admin, member, or viewer.",
            }
        ),
    })
    .strict();


export const updateMemberCapacitySchema = z
    .object({
        weeklyCapacityHours: z
            .number()
            .finite("Weekly capacity must be a finite number.")
            .min(0, "Weekly capacity cannot be negative.")
            .max(168, "Weekly capacity cannot exceed 168 hours.")
            .nullable(),
    })
    .strict();


export const workspaceIdParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
    })
    .strict();


export const workspaceMemberParamsSchema = z
    .object({
        workspaceId: objectIdSchema("workspaceId"),
        memberId: objectIdSchema("memberId"),
    })
    .strict();


export const invitationIdParamsSchema = z
    .object({
        invitationId: objectIdSchema("invitationId"),
    })
    .strict();
