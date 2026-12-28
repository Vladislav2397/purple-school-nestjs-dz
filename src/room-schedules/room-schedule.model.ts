import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types, type HydratedDocument } from 'mongoose';

export enum RoomScheduleStatus {
  Booked = 'booked',
  Cancelled = 'cancelled',
}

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

  @Prop({
    type: String,
    enum: RoomScheduleStatus,
    required: true,
    default: RoomScheduleStatus.Booked,
  })
  status: RoomScheduleStatus;
}

export type RoomScheduleDocument = HydratedDocument<RoomSchedule>;

export const RoomScheduleSchema = SchemaFactory.createForClass(RoomSchedule);

// Одна комната — одно активное бронирование в день, отменённые день не занимают
RoomScheduleSchema.index(
  { roomId: 1, date: 1 },
  {
    unique: true,
    partialFilterExpression: { status: RoomScheduleStatus.Booked },
  },
);
