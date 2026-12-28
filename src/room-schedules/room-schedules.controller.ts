import {
  Body,
  Controller,
  Delete,
  Get,
  NotImplementedException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';

@Controller('room-schedules')
export class RoomSchedulesController {
  @Post()
  create(@Body() _body: unknown) {
    throw new NotImplementedException();
  }

  @Get()
  findAll() {
    throw new NotImplementedException();
  }

  @Get(':id')
  findOne(@Param('id') _id: string) {
    throw new NotImplementedException();
  }

  @Patch(':id')
  update(@Param('id') _id: string, @Body() _body: unknown) {
    throw new NotImplementedException();
  }

  @Delete(':id')
  remove(@Param('id') _id: string) {
    throw new NotImplementedException();
  }
}
