import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));

export const registerSchema = z.object({
    name: z.string().trim().min(1, "Enter your name").max(80),
    email,
    password: z.string().min(8, "At least 8 characters").max(72, "At most 72 characters")
});

export const loginSchema = z.object({
    email,
    password: z.string().min(1).max(72)
});

export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(1).max(100), password: registerSchema.shape.password });
