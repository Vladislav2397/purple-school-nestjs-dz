import { Module } from '@nestjs/common';
import { RoomSchedulesController } from './room-schedules.controller.js';

@Module({
  controllers: [RoomSchedulesController],
})
export class RoomSchedulesModule {}
