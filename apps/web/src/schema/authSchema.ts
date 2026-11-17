import { z } from 'zod';
import { StockRole, TerreniRole } from '@/interfaces';

export const PASSWORD_MIN_LENGTH = 8;

// Shared by new users and password changes; mirrors nestjs-api's DTO rules.
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Të paktën ${PASSWORD_MIN_LENGTH} karaktere`)
  .regex(/[A-Za-z]/, 'Përfshini të paktën një shkronjë')
  .regex(/\d/, 'Përfshini të paktën një numër');

export const loginSchema = z.object({
  email: z.string().trim().email('Shkruani një email të vlefshëm'),
  password: z.string().min(1, 'Fjalëkalimi është i detyrueshëm'),
});

// "Përdoruesit": an office login, its role and its person in Company
// structure ('' = none).
const userFields = {
  fullName: z.string().trim().min(2, 'Shkruani emrin e plotë'),
  email: z.string().trim().email('Shkruani një email të vlefshëm'),
  role: z.nativeEnum(StockRole),
  terreniRole: z.nativeEnum(TerreniRole),
  customsFinance: z.boolean(),
  employeeId: z.string(),
};

/** A changed login: the password is reset on its own. */
export const editUserSchema = z.object(userFields);

/** A new login, with its first password. */
export const newUserSchema = z
  .object({ ...userFields, password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Fjalëkalimet nuk përputhen',
    path: ['confirmPassword'],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Shkruani emrin e plotë'),
  email: z.string().trim().email('Shkruani një email të vlefshëm'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Shkruani fjalëkalimin aktual'),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Fjalëkalimet nuk përputhen',
    path: ['confirmPassword'],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Duhet të ndryshojë nga fjalëkalimi aktual',
    path: ['newPassword'],
  });

/** An admin sets a new password for someone on the team. */
export const resetPasswordSchema = z
  .object({ newPassword, confirmPassword: z.string() })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Fjalëkalimet nuk përputhen',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type EditUserFormValues = z.infer<typeof editUserSchema>;
export type NewUserFormValues = z.infer<typeof newUserSchema>;
export type ProfileFormValues = z.infer<typeof profileSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
