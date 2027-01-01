import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { duplicateKeyToConflict } from '../common/duplicate-key.js';
import { Room, RoomStatus } from '../rooms/room.model.js';
import { RoomsService } from '../rooms/rooms.service.js';
import { Role, type UserDocument } from '../users/user.model.js';
import {
  RoomSchedule,
  RoomScheduleStatus,
  type RoomScheduleDocument,
} from './room-schedule.model.js';
import type {
  CreateRoomScheduleDto,
  RoomBookingStatistics,
  UpdateRoomScheduleDto,
} from './room-schedules.schemas.js';

const DATE_TAKEN = 'Комната уже забронирована на эту дату';

@Injectable()
export class RoomSchedulesService {
  constructor(
    @InjectModel(RoomSchedule.name)
    private readonly roomScheduleModel: Model<RoomSchedule>,
    @InjectModel(Room.name)
    private readonly roomModel: Model<Room>,
    private readonly roomsService: RoomsService,
  ) {}

  async create(
    dto: CreateRoomScheduleDto,
    user: UserDocument,
  ): Promise<RoomScheduleDocument> {
    // 404, если комнаты нет или она удалена
    await this.roomsService.findOne(dto.roomId);
    // Поиска по roomId + date перед созданием нет намеренно: два одновременных запроса
    // могут оба не найти запись и оба создать бронь. Повтор отклоняет уникальный индекс
    // (см. room-schedule.model.ts), его ошибку превращаем в 409.
    try {
      return await new this.roomScheduleModel({
        ...dto,
        userId: user._id,
      }).save();
    } catch (error) {
      throw duplicateKeyToConflict(error, DATE_TAKEN);
    }
  }

  findAll(user: UserDocument): Promise<RoomScheduleDocument[]> {
    return this.roomScheduleModel
      .find(accessibleFilter(user))
      .sort({ date: 1, _id: 1 })
      .exec();
  }

  async findOne(id: string, user: UserDocument): Promise<RoomScheduleDocument> {
    const roomSchedule = await this.roomScheduleModel
      .findOne({ _id: id, ...accessibleFilter(user) })
      .exec();
    return roomSchedule ?? notFound();
  }

  async update(
    id: string,
    dto: UpdateRoomScheduleDto,
    user: UserDocument,
  ): Promise<RoomScheduleDocument> {
    const current = await this.findOne(id, user);
    await this.roomsService.findOne(dto.roomId ?? current.roomId.toString());
    try {
      const updated = await this.roomScheduleModel
        .findOneAndUpdate(
          { _id: id, ...accessibleFilter(user) },
          { $set: dto },
          { returnDocument: 'after' },
        )
        .exec();
      return updated ?? notFound();
    } catch (error) {
      throw duplicateKeyToConflict(error, DATE_TAKEN);
    }
  }

  // Считаем дни на стороне MongoDB: одна активная бронь — один день комнаты.
  // Комнаты без броней тоже попадают в отчёт с нулём, иначе нельзя увидеть
  // наименее загруженные номера.
  getStatistics(month: string): Promise<RoomBookingStatistics[]> {
    const { from, toExclusive } = monthRange(month);
    return this.roomModel
      .aggregate<RoomBookingStatistics>([
        { $match: { status: RoomStatus.Active } },
        {
          $lookup: {
            from: 'room_schedules',
            let: { roomId: '$_id' },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ['$roomId', '$$roomId'] },
                  status: RoomScheduleStatus.Booked,
                  date: { $gte: from, $lt: toExclusive },
                },
              },
              { $count: 'bookedDays' },
            ],
            as: 'stats',
          },
        },
        {
          $project: {
            _id: 0,
            roomNumber: '$number',
            bookedDays: { $ifNull: [{ $first: '$stats.bookedDays' }, 0] },
          },
        },
        { $sort: { roomNumber: 1 } },
      ])
      .exec();
  }

  // Soft delete: бронирование отменяется, запись остаётся в базе
  async remove(id: string, user: UserDocument): Promise<void> {
    const { matchedCount } = await this.roomScheduleModel
      .updateOne(
        { _id: id, ...accessibleFilter(user) },
        { $set: { status: RoomScheduleStatus.Cancelled } },
      )
      .exec();
    if (matchedCount === 0) {
      notFound();
    }
  }
}

// Владельца проверяем в запросе к базе: RolesGuard знает только роль, но не запись.
// admin видит все активные брони, остальные только свои, чужая бронь даёт 404.
function accessibleFilter(user: UserDocument) {
  return user.role === Role.Admin
    ? { status: RoomScheduleStatus.Booked }
    : { userId: user._id, status: RoomScheduleStatus.Booked };
}

function notFound(): never {
  throw new NotFoundException('Бронирование не найдено');
}

// Даты хранятся строками YYYY-MM-DD, поэтому границы месяца сравниваются лексикографически
function monthRange(month: string): { from: string; toExclusive: string } {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const from = `${month}-01`;
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  const toExclusive = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
  return { from, toExclusive };
}
