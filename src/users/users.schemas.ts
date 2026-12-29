import { z } from 'zod';
import { Role } from './user.model.js';

const ROLES = Object.values(Role).join(', ');

export const stringSchema = z.string({
  error: (issue) =>
    issue.input === undefined ? 'Поле не передано' : 'Ожидается строка',
});

export const emailSchema = stringSchema
  .trim()
  .toLowerCase()
  .pipe(z.email('Некорректный email'));

export const userDataSchema = z.strictObject({
  email: emailSchema,
  password: stringSchema
    .min(8, 'Пароль должен содержать минимум 8 символов')
    // bcrypt учитывает только первые 72 байта
    .refine(
      (password) => Buffer.byteLength(password) <= 72,
      'Пароль слишком длинный',
    ),
  name: stringSchema
    .trim()
    .min(1, 'Имя не может быть пустым')
    .max(100, 'Имя слишком длинное'),
  phone: stringSchema
    .trim()
    .regex(/^\+?\d{10,15}$/, 'Ожидается телефон из 10–15 цифр'),
});

export const createUserSchema = userDataSchema.extend({
  role: z
    .enum(Role, { error: `Допустимые значения: ${ROLES}` })
    .default(Role.User),
});
export type CreateUserDto = z.infer<typeof createUserSchema>;
