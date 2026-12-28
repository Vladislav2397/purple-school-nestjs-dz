import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RoomsModule } from '../rooms/rooms.module.js';
import { RoomSchedule, RoomScheduleSchema } from './room-schedule.model.js';
import { RoomSchedulesController } from './room-schedules.controller.js';
import { RoomSchedulesService } from './room-schedules.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: RoomSchedule.name, schema: RoomScheduleSchema },
    ]),
    RoomsModule,
  ],
  controllers: [RoomSchedulesController],
  providers: [RoomSchedulesService],
})
export class RoomSchedulesModule {}
