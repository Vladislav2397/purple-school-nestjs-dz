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
  create(@Body({ schema: createRoomSchema }) dto: CreateRoomDto) {
    return this.roomsService.create(dto);
  }

  @Get()
  findAll() {
    return this.roomsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: objectIdSchema }) id: string,
    @Body({ schema: updateRoomSchema }) dto: UpdateRoomDto,
  ) {
    return this.roomsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.roomsService.remove(id);
  }
}
