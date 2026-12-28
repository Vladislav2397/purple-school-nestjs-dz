import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  RoomSchedule,
  RoomScheduleSchema,
} from '../room-schedules/room-schedule.model.js';
import { Room, RoomSchema } from './room.model.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

@Module({
  imports: [
    // Модель бронирования, а не RoomSchedulesModule: он сам импортирует RoomsModule
    MongooseModule.forFeature([
      { name: Room.name, schema: RoomSchema },
      { name: RoomSchedule.name, schema: RoomScheduleSchema },
    ]),
  ],
  controllers: [RoomsController],
  providers: [RoomsService],
  exports: [RoomsService],
})
export class RoomsModule {}
