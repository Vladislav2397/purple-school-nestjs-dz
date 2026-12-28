import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { RoomsModule } from './rooms/rooms.module.js';
import { RoomSchedulesModule } from './room-schedules/room-schedules.module.js';

@Module({
  imports: [RoomsModule, RoomSchedulesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
