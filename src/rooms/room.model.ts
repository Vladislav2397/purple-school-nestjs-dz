import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export enum RoomType {
  Standard = 'standard',
  Comfort = 'comfort',
  Suite = 'suite',
}

export enum RoomStatus {
  Active = 'active',
  Deleted = 'deleted',
}

@Schema({
  collection: 'rooms',
  timestamps: true,
  versionKey: false,
})
export class Room {
  @Prop({ type: Number, required: true })
  number: number;

  @Prop({ type: String, enum: RoomType, required: true })
  type: RoomType;

  @Prop({ type: Boolean, default: false })
  hasSeaView: boolean;

  @Prop({
    type: String,
    enum: RoomStatus,
    required: true,
    default: RoomStatus.Active,
  })
  status: RoomStatus;
}

export type RoomDocument = HydratedDocument<Room>;

export const RoomSchema = SchemaFactory.createForClass(Room);

// Номер уникален только среди неудалённых комнат
RoomSchema.index(
  { number: 1 },
  {
    unique: true,
    partialFilterExpression: { status: RoomStatus.Active },
  },
);
