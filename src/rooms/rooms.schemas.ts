import { z } from 'zod';
import { RoomType } from './room.model.js';

const ROOM_TYPES = Object.values(RoomType).join(', ');

export const createRoomSchema = z.strictObject({
  number: z
    .number({
      error: (issue) =>
        issue.input === undefined ? 'Поле не передано' : 'Ожидается число',
    })
    .int('Ожидается целое число')
    .positive('Ожидается положительное целое число'),
  type: z.enum(RoomType, {
    error: (issue) =>
      issue.input === undefined
        ? 'Поле не передано'
        : `Допустимые значения: ${ROOM_TYPES}`,
  }),
  hasSeaView: z.boolean('Ожидается булево значение').optional(),
});
export type CreateRoomDto = z.infer<typeof createRoomSchema>;

export const updateRoomSchema = createRoomSchema
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Нет полей для обновления');
export type UpdateRoomDto = z.infer<typeof updateRoomSchema>;
