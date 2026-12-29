import { z } from 'zod';

export const objectIdSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? 'Поле не передано' : 'Ожидается строка',
  })
  .regex(/^[0-9a-f]{24}$/i, 'Некорректный идентификатор');
