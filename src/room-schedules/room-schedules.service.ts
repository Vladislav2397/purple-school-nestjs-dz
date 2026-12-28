import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { duplicateKeyToConflict } from '../common/duplicate-key.js';
import { RoomsService } from '../rooms/rooms.service.js';
import {
  RoomSchedule,
  RoomScheduleStatus,
  type RoomScheduleDocument,
} from './room-schedule.model.js';
import type {
  CreateRoomScheduleDto,
  UpdateRoomScheduleDto,
} from './room-schedules.schemas.js';

const DATE_TAKEN = 'Комната уже забронирована на эту дату';

@Injectable()
export class RoomSchedulesService {
  constructor(
    @InjectModel(RoomSchedule.name)
    private readonly roomScheduleModel: Model<RoomSchedule>,
    private readonly roomsService: RoomsService,
  ) {}

  async create(dto: CreateRoomScheduleDto): Promise<RoomScheduleDocument> {
    // 404, если комнаты нет или она удалена
    await this.roomsService.findOne(dto.roomId);
    // Поиска по roomId + date перед созданием нет намеренно: два одновременных запроса
    // могут оба не найти запись и оба создать бронь. Повтор отклоняет уникальный индекс
    // (см. room-schedule.model.ts), его ошибку превращаем в 409.
    try {
      return await new this.roomScheduleModel(dto).save();
    } catch (error) {
      throw duplicateKeyToConflict(error, DATE_TAKEN);
    }
  }

  findAll(): Promise<RoomScheduleDocument[]> {
    return this.roomScheduleModel
      .find({ status: RoomScheduleStatus.Booked })
      .sort({ date: 1, _id: 1 })
      .exec();
  }

  async findOne(id: string): Promise<RoomScheduleDocument> {
    const roomSchedule = await this.roomScheduleModel
      .findOne({ _id: id, status: RoomScheduleStatus.Booked })
      .exec();
    return roomSchedule ?? notFound();
  }

  async update(
    id: string,
    dto: UpdateRoomScheduleDto,
  ): Promise<RoomScheduleDocument> {
    const current = await this.findOne(id);
    await this.roomsService.findOne(dto.roomId ?? current.roomId.toString());
    try {
      const updated = await this.roomScheduleModel
        .findOneAndUpdate(
          { _id: id, status: RoomScheduleStatus.Booked },
          { $set: dto },
          { returnDocument: 'after' },
        )
        .exec();
      return updated ?? notFound();
    } catch (error) {
      throw duplicateKeyToConflict(error, DATE_TAKEN);
    }
  }

  // Soft delete: бронирование отменяется, запись остаётся в базе
  async remove(id: string): Promise<void> {
    const { matchedCount } = await this.roomScheduleModel
      .updateOne(
        { _id: id, status: RoomScheduleStatus.Booked },
        { $set: { status: RoomScheduleStatus.Cancelled } },
      )
      .exec();
    if (matchedCount === 0) {
      notFound();
    }
  }
}

function notFound(): never {
  throw new NotFoundException('Бронирование не найдено');
}
