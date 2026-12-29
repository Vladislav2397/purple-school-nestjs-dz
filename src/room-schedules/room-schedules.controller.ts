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
import { Roles } from '../auth/roles.decorator.js';
import { objectIdSchema } from '../common/object-id.schema.js';
import { Role } from '../users/user.model.js';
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
  @Roles(Role.User, Role.Admin)
  create(
    @Body({ schema: createRoomScheduleSchema }) dto: CreateRoomScheduleDto,
  ) {
    return this.roomSchedulesService.create(dto);
  }

  @Get()
  @Roles(Role.User, Role.Admin)
  findAll() {
    return this.roomSchedulesService.findAll();
  }

  @Get(':id')
  @Roles(Role.User, Role.Admin)
  findOne(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomSchedulesService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.Admin)
  update(
    @Param('id', { schema: objectIdSchema }) id: string,
    @Body({ schema: updateRoomScheduleSchema }) dto: UpdateRoomScheduleDto,
  ) {
    return this.roomSchedulesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.User, Role.Admin)
  @HttpCode(204)
  remove(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomSchedulesService.remove(id);
  }
}
