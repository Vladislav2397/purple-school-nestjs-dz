import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { objectIdSchema } from '../common/object-id.schema.js';
import {
  createRoomScheduleSchema,
  updateRoomScheduleSchema,
  type CreateRoomScheduleDto,
  type UpdateRoomScheduleDto,
} from './room-schedules.schemas.js';
import { RoomSchedulesService } from './room-schedules.service.js';

@Controller('room-schedules')
export class RoomSchedulesController {
  constructor(private readonly roomSchedulesService: RoomSchedulesService) {}

  @Post()
  create(
    @Body({ schema: createRoomScheduleSchema }) dto: CreateRoomScheduleDto,
  ) {
    return this.roomSchedulesService.create(dto);
  }

  @Get()
  findAll() {
    return this.roomSchedulesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomSchedulesService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: objectIdSchema }) id: string,
    @Body({ schema: updateRoomScheduleSchema }) dto: UpdateRoomScheduleDto,
  ) {
    return this.roomSchedulesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomSchedulesService.remove(id);
  }
}
