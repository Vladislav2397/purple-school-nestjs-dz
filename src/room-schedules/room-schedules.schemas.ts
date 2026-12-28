import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, 'Некорректный идентификатор');

export const createRoomScheduleSchema = z.strictObject({
  roomId: objectIdSchema,
  // Только существующая дата YYYY-MM-DD: значение со временем не пройдёт.
  date: z.iso.date('Ожидается дата в формате YYYY-MM-DD'),
});
export type CreateRoomScheduleDto = z.infer<typeof createRoomScheduleSchema>;

export const updateRoomScheduleSchema = createRoomScheduleSchema
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Нет полей для обновления');
export type UpdateRoomScheduleDto = z.infer<typeof updateRoomScheduleSchema>;
