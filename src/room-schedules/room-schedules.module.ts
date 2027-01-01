import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Room, RoomSchema } from '../rooms/room.model.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { RoomSchedule, RoomScheduleSchema } from './room-schedule.model.js';
import { RoomSchedulesController } from './room-schedules.controller.js';
import { RoomSchedulesService } from './room-schedules.service.js';

@Module({
  imports: [
    // Модель комнаты, а не только RoomsModule: агрегация статистики читает обе коллекции
    MongooseModule.forFeature([
      { name: RoomSchedule.name, schema: RoomScheduleSchema },
      { name: Room.name, schema: RoomSchema },
    ]),
    RoomsModule,
  ],
  controllers: [RoomSchedulesController],
  providers: [RoomSchedulesService],
})
export class RoomSchedulesModule {}
