import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcryptjs';
import type { Model } from 'mongoose';
import { duplicateKeyToConflict } from '../common/duplicate-key.js';
import { User, type UserDocument } from './user.model.js';
import type { CreateUserDto } from './users.schemas.js';

export const PASSWORD_SALT_ROUNDS = 10;
const EMAIL_TAKEN = 'Пользователь с таким email уже существует';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async create(dto: CreateUserDto): Promise<UserDocument> {
    const password = await hash(dto.password, PASSWORD_SALT_ROUNDS);
    try {
      return await new this.userModel({ ...dto, password }).save();
    } catch (error) {
      throw duplicateKeyToConflict(error, EMAIL_TAKEN);
    }
  }

  async findById(id: string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();
    return user ?? notFound();
  }

  async findByEmail(email: string): Promise<UserDocument> {
    const user = await this.userModel.findOne({ email }).exec();
    return user ?? notFound();
  }

  // Только для входа: возвращает пользователя вместе с хешем пароля
  findCredentials(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).select('+password').exec();
  }
}

function notFound(): never {
  throw new NotFoundException('Пользователь не найден');
}
