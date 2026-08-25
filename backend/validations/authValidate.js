import { z } from "zod";

export const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .email("Invalid email address.");


export const strongPasswordSchema = z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100, "Password cannot exceed 100 characters.")
    .regex(/[A-Z]/, "Password must contain an uppercase letter.")
    .regex(/[a-z]/, "Password must contain a lowercase letter.")
    .regex(/[0-9]/, "Password must contain a number.")
    .regex(/[^A-Za-z0-9]/, "Password must contain a special character.");


export const loginPasswordSchema = z
    .string()
    .min(1, "Password is required.")
    .max(100, "Password cannot exceed 100 characters.");


export const loginSchema = z
    .object({
        email: emailSchema,
        password: loginPasswordSchema,
    })
    .strict();


export const registerSchema = z
    .object( {
        name: z
            .string()
            .trim()
            .min(3, "Name must be at least 3 characters.")
            .max(50, "Name cannot exceed 50 characters."),

        email: emailSchema,

        password: strongPasswordSchema,
    })
    .strict();   // .strict() helps ensure the request matches exactly what you expect

