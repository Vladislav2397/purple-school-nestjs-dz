import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection, Model } from 'mongoose';
import type { App } from 'supertest/types.js';
import { RoomSchedule } from '../src/room-schedules/room-schedule.model.js';
import { Room } from '../src/rooms/room.model.js';

export interface TestApp {
  server: App;
  roomModel: Model<Room>;
  roomScheduleModel: Model<RoomSchedule>;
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

  const connection = app.get<Connection>(getConnectionToken());
  const roomModel = app.get<Model<Room>>(getModelToken(Room.name), {
    strict: false,
  });
  const roomScheduleModel = app.get<Model<RoomSchedule>>(
    getModelToken(RoomSchedule.name),
    { strict: false },
  );

  return {
    server: app.getHttpServer(),
    roomModel,
    roomScheduleModel,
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
