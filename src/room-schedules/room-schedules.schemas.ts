import { z } from 'zod';
import { objectIdSchema } from '../common/object-id.schema.js';

export const createRoomScheduleSchema = z.strictObject({
  roomId: objectIdSchema,
  // Только существующая дата YYYY-MM-DD: значение со временем не пройдёт.
  date: z.iso.date({
    error: (issue) =>
      issue.input === undefined
        ? 'Поле не передано'
        : 'Ожидается дата в формате YYYY-MM-DD',
  }),
});
export type CreateRoomScheduleDto = z.infer<typeof createRoomScheduleSchema>;

export const updateRoomScheduleSchema = createRoomScheduleSchema
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Нет полей для обновления');
export type UpdateRoomScheduleDto = z.infer<typeof updateRoomScheduleSchema>;
