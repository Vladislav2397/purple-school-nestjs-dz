import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { duplicateKeyToConflict } from '../common/duplicate-key.js';
import { Room, RoomStatus, type RoomDocument } from './room.model.js';
import type { CreateRoomDto, UpdateRoomDto } from './rooms.schemas.js';

const NUMBER_TAKEN = 'Комната с таким номером уже существует';

@Injectable()
export class RoomsService {
  constructor(
    @InjectModel(Room.name) private readonly roomModel: Model<Room>,
  ) {}

  async create(dto: CreateRoomDto): Promise<RoomDocument> {
    try {
      return await new this.roomModel(dto).save();
    } catch (error) {
      throw duplicateKeyToConflict(error, NUMBER_TAKEN);
    }
  }

  findAll(): Promise<RoomDocument[]> {
    return this.roomModel
      .find({ status: RoomStatus.Active })
      .sort({ number: 1 })
      .exec();
  }

  async findOne(id: string): Promise<RoomDocument> {
    const room = await this.roomModel
      .findOne({ _id: id, status: RoomStatus.Active })
      .exec();
    return room ?? notFound();
  }

  async update(id: string, dto: UpdateRoomDto): Promise<RoomDocument> {
    try {
      const updated = await this.roomModel
        .findOneAndUpdate(
          { _id: id, status: RoomStatus.Active },
          { $set: dto },
          { returnDocument: 'after' },
        )
        .exec();
      return updated ?? notFound();
    } catch (error) {
      throw duplicateKeyToConflict(error, NUMBER_TAKEN);
    }
  }

  // Soft delete: запись остаётся в базе, меняется только статус
  async remove(id: string): Promise<void> {
    const { matchedCount } = await this.roomModel
      .updateOne(
        { _id: id, status: RoomStatus.Active },
        { $set: { status: RoomStatus.Deleted } },
      )
      .exec();
    if (matchedCount === 0) {
      notFound();
    }
  }
}

function notFound(): never {
  throw new NotFoundException('Комната не найдена');
}
