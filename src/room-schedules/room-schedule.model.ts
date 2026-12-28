import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types, type HydratedDocument } from 'mongoose';

@Schema({
  collection: 'room_schedules',
  timestamps: true,
  versionKey: false,
})
export class RoomSchedule {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Room', required: true })
  roomId: Types.ObjectId;

  // YYYY-MM-DD: строка
  @Prop({ type: String, required: true })
  date: string;
}

export type RoomScheduleDocument = HydratedDocument<RoomSchedule>;

export const RoomScheduleSchema = SchemaFactory.createForClass(RoomSchedule);

// Одна комната — одно бронирование в день
RoomScheduleSchema.index({ roomId: 1, date: 1 }, { unique: true });
