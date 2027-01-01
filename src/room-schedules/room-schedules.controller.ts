import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { objectIdSchema } from '../common/object-id.schema.js';
import { Role, type UserDocument } from '../users/user.model.js';
import {
  createRoomScheduleSchema,
  statisticsQuerySchema,
  updateRoomScheduleSchema,
  type CreateRoomScheduleDto,
  type StatisticsQuery,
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
    @CurrentUser() user: UserDocument,
  ) {
    return this.roomSchedulesService.create(dto, user);
  }

  @Get()
  @Roles(Role.User, Role.Admin)
  findAll(@CurrentUser() user: UserDocument) {
    return this.roomSchedulesService.findAll(user);
  }

  // Объявлен до ':id', иначе Express примет 'statistics' за идентификатор
  @Get('statistics')
  @Roles(Role.Admin)
  getStatistics(
    @Query({ schema: statisticsQuerySchema }) query: StatisticsQuery,
  ) {
    return this.roomSchedulesService.getStatistics(query.month);
  }

  @Get(':id')
  @Roles(Role.User, Role.Admin)
  findOne(
    @Param('id', { schema: objectIdSchema }) id: string,
    @CurrentUser() user: UserDocument,
  ) {
    return this.roomSchedulesService.findOne(id, user);
  }

  @Patch(':id')
  @Roles(Role.Admin)
  update(
    @Param('id', { schema: objectIdSchema }) id: string,
    @Body({ schema: updateRoomScheduleSchema }) dto: UpdateRoomScheduleDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.roomSchedulesService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.User, Role.Admin)
  @HttpCode(204)
  remove(
    @Param('id', { schema: objectIdSchema }) id: string,
    @CurrentUser() user: UserDocument,
  ) {
    return this.roomSchedulesService.remove(id, user);
  }
}
