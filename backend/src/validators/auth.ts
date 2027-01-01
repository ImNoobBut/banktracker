import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1).max(200),
});

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(200)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  username: z.string().min(1).max(80),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  newPassword: passwordSchema,
});

export const setupSchema = z.object({
  setupToken: z.string().min(8),
  zyEmail: z.string().email(),
  zyUsername: z.string().min(2).max(40),
  zyPassword: passwordSchema,
  icyEmail: z.string().email(),
  icyUsername: z.string().min(2).max(40),
  icyPassword: passwordSchema,
});
