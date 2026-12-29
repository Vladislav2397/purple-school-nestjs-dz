import {
  ConflictException,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Role, User } from './user.model.js';
import { createUserSchema } from './users.schemas.js';
import { UsersService } from './users.service.js';

// Создаёт первого администратора из переменных окружения:
// через регистрацию получить роль admin нельзя.
@Injectable()
export class AdminSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeeder.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.configService.get<string>('ADMIN_EMAIL');
    const password = this.configService.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      return;
    }

    const result = createUserSchema.safeParse({
      email,
      password,
      name: this.configService.get<string>('ADMIN_NAME') || 'Admin',
      phone: this.configService.get<string>('ADMIN_PHONE'),
      role: Role.Admin,
    });
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new Error(`Некорректные настройки администратора: ${issues}`);
    }

    // Существующего пользователя не повышаем: этот email мог занять кто-то другой
    const existing = await this.userModel
      .findOne({ email: result.data.email })
      .exec();
    if (existing) {
      if (existing.role !== Role.Admin) {
        this.logger.warn(
          'ADMIN_EMAIL уже занят пользователем без роли admin, администратор не создан',
        );
      }
      return;
    }

    try {
      await this.usersService.create(result.data);
      this.logger.log(`Создан администратор ${result.data.email}`);
    } catch (error) {
      // Другой экземпляр приложения успел создать его раньше
      if (!(error instanceof ConflictException)) {
        throw error;
      }
    }
  }
}
