import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { mongo, type Model } from 'mongoose';
import {
  RoomSchedule,
  type RoomScheduleDocument,
} from './room-schedule.model.js';
import type {
  CreateRoomScheduleDto,
  UpdateRoomScheduleDto,
} from './room-schedules.schemas.js';

const DUPLICATE_KEY_CODE = 11000;

@Injectable()
export class RoomSchedulesService {
  constructor(
    @InjectModel(RoomSchedule.name)
    private readonly roomScheduleModel: Model<RoomSchedule>,
  ) {}

  async create(dto: CreateRoomScheduleDto): Promise<RoomScheduleDocument> {
    try {
      return await new this.roomScheduleModel(dto).save();
    } catch (error) {
      throw toConflict(error);
    }
  }

  findAll(): Promise<RoomScheduleDocument[]> {
    return this.roomScheduleModel.find().sort({ date: 1, _id: 1 }).exec();
  }

  async findOne(id: string): Promise<RoomScheduleDocument> {
    return (await this.roomScheduleModel.findById(id).exec()) ?? notFound();
  }

  async update(
    id: string,
    dto: UpdateRoomScheduleDto,
  ): Promise<RoomScheduleDocument> {
    try {
      const updated = await this.roomScheduleModel
        .findByIdAndUpdate(id, { $set: dto }, { returnDocument: 'after' })
        .exec();
      return updated ?? notFound();
    } catch (error) {
      throw toConflict(error);
    }
  }

  async remove(id: string): Promise<void> {
    const { deletedCount } = await this.roomScheduleModel
      .deleteOne({ _id: id })
      .exec();
    if (deletedCount === 0) {
      notFound();
    }
  }
}

function notFound(): never {
  throw new NotFoundException('Бронирование не найдено');
}

// Нарушение уникального индекса превращаем в 409, остальные ошибки не меняем.
function toConflict(error: unknown): unknown {
  if (
    error instanceof mongo.MongoServerError &&
    error.code === DUPLICATE_KEY_CODE
  ) {
    return new ConflictException('Комната уже забронирована на эту дату');
  }
  return error;
}
