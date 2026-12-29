import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection, Model } from 'mongoose';
import request, { type Agent } from 'supertest';
import type { App } from 'supertest/types.js';
import { RoomSchedule } from '../src/room-schedules/room-schedule.model.js';
import { Room } from '../src/rooms/room.model.js';
import { Role, User, type UserDocument } from '../src/users/user.model.js';

export interface TestUser {
  user: UserDocument;
  /** Клиент, который отправляет запросы с токеном этого пользователя. */
  api: Agent;
}

export interface TestApp {
  server: App;
  /** Запросы от имени администратора. */
  api: Agent;
  roomModel: Model<Room>;
  roomScheduleModel: Model<RoomSchedule>;
  userModel: Model<User>;
  /** Создаёт пользователя и выдаёт ему токен без обращения к /auth. */
  signIn: (role: Role) => Promise<TestUser>;
  /** Удаляет документы, но сохраняет коллекции и их уникальные индексы. */
  clear: () => Promise<void>;
  /** Удаляет временную базу и закрывает приложение. */
  close: () => Promise<void>;
}

// Vitest запускает файлы параллельно, поэтому у каждого файла своя база.
export async function createTestApp(): Promise<TestApp> {
  const uri = new URL(process.env.MONGODB_URI!);
  uri.pathname = `/nestjs-dz-test-${randomUUID().slice(0, 8)}`;
  process.env.MONGODB_URI = uri.toString();

  // Импорт после подмены переменной: ConfigModule читает окружение при импорте.
  const { AppModule } = await import('../src/app.module.js');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication<App> = moduleRef.createNestApplication();
  await app.init();

  const server = app.getHttpServer();
  const connection = app.get<Connection>(getConnectionToken());
  const roomModel = app.get<Model<Room>>(getModelToken(Room.name), {
    strict: false,
  });
  const roomScheduleModel = app.get<Model<RoomSchedule>>(
    getModelToken(RoomSchedule.name),
    { strict: false },
  );
  const userModel = app.get<Model<User>>(getModelToken(User.name), {
    strict: false,
  });
  const jwtService = app.get(JwtService, { strict: false });

  const signIn = async (role: Role): Promise<TestUser> => {
    const user = await userModel.create({
      email: `${randomUUID()}@example.com`,
      password: 'not-used',
      name: 'Test',
      phone: '+79990000000',
      role,
    });
    const token = await jwtService.signAsync({ sub: user._id.toString() });
    const api = request.agent(server).set('Authorization', `Bearer ${token}`);
    return { user, api };
  };

  const admin = await signIn(Role.Admin);

  return {
    server,
    api: admin.api,
    roomModel,
    roomScheduleModel,
    userModel,
    signIn,
    // Пользователи остаются: администратор нужен всем тестам файла
    clear: async () => {
      await roomScheduleModel.deleteMany({});
      await roomModel.deleteMany({});
    },
    close: async () => {
      await connection.dropDatabase();
      await app.close();
    },
  };
}
