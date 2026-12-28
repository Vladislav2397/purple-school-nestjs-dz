import { z } from 'zod';
import { RoomType } from './room.model.js';

export const createRoomSchema = z.strictObject({
  number: z.number().int().positive(),
  type: z.enum(RoomType),
  hasSeaView: z.boolean().optional(),
});
export type CreateRoomDto = z.infer<typeof createRoomSchema>;

export const updateRoomSchema = createRoomSchema
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Нет полей для обновления');
export type UpdateRoomDto = z.infer<typeof updateRoomSchema>;
