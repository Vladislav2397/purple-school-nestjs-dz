import { z } from 'zod';
import {
  emailSchema,
  stringSchema,
  userDataSchema,
} from '../users/users.schemas.js';

// Роль при регистрации не принимается: новый пользователь всегда user
export const registerSchema = userDataSchema;
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: stringSchema.min(1, 'Пароль не может быть пустым'),
});
export type LoginDto = z.infer<typeof loginSchema>;
