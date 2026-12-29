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
  createRoomSchema,
  updateRoomSchema,
  type CreateRoomDto,
  type UpdateRoomDto,
} from './rooms.schemas.js';
import { RoomsService } from './rooms.service.js';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Post()
  @Roles(Role.Admin)
  create(@Body({ schema: createRoomSchema }) dto: CreateRoomDto) {
    return this.roomsService.create(dto);
  }

  @Get()
  @Roles(Role.User, Role.Admin)
  findAll() {
    return this.roomsService.findAll();
  }

  @Get(':id')
  @Roles(Role.User, Role.Admin)
  findOne(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.Admin)
  update(
    @Param('id', { schema: objectIdSchema }) id: string,
    @Body({ schema: updateRoomSchema }) dto: UpdateRoomDto,
  ) {
    return this.roomsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.Admin)
  @HttpCode(204)
  remove(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomsService.remove(id);
  }
}
