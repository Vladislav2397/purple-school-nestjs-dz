import { Types } from 'mongoose';
import request from 'supertest';
import { RoomScheduleStatus } from '../src/room-schedules/room-schedule.model.js';
import { RoomStatus, RoomType, type Room } from '../src/rooms/room.model.js';
import { createTestApp, type TestApp } from './test-app.js';

const ROOM_NOT_FOUND = 'Комната не найдена';
const NUMBER_TAKEN = 'Комната с таким номером уже существует';
const HAS_BOOKINGS = 'Нельзя удалить комнату с активными бронированиями';

describe('Rooms (e2e)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterEach(() => testApp.clear());

  afterAll(() => testApp?.close());

  const seedRoom = (data: Partial<Room> = {}) =>
    testApp.roomModel.create({ number: 101, type: RoomType.Standard, ...data });

  describe('POST /rooms', () => {
    it('создаёт комнату со всеми полями', async () => {
      const dto = { number: 101, type: RoomType.Suite, hasSeaView: true };

      const { body } = await request(testApp.server)
        .post('/rooms')
        .send(dto)
        .expect(201);

      expect(body).toMatchObject({ ...dto, status: RoomStatus.Active });
      const saved = await testApp.roomModel.findById(body._id).lean();
      expect(saved).toMatchObject({ ...dto, status: RoomStatus.Active });
    });

    it('подставляет hasSeaView = false, если поле не передано', async () => {
      const { body } = await request(testApp.server)
        .post('/rooms')
        .send({ number: 101, type: RoomType.Standard })
        .expect(201);

      expect(body.hasSeaView).toBe(false);
    });

    it('позволяет занять номер удалённой комнаты', async () => {
      await seedRoom({ status: RoomStatus.Deleted });

      await request(testApp.server)
        .post('/rooms')
        .send({ number: 101, type: RoomType.Standard })
        .expect(201);
    });

    it('возвращает 409, если номер уже занят', async () => {
      await seedRoom();

      const { body } = await request(testApp.server)
        .post('/rooms')
        .send({ number: 101, type: RoomType.Comfort })
        .expect(409);

      expect(body.message).toBe(NUMBER_TAKEN);
      expect(await testApp.roomModel.countDocuments()).toBe(1);
    });

    it.each([
      [
        'пустое тело',
        {},
        ['number: Поле не передано', 'type: Поле не передано'],
      ],
      ['нет номера', { type: RoomType.Standard }, ['number: Поле не передано']],
      ['нет типа', { number: 101 }, ['type: Поле не передано']],
      [
        'номер строкой',
        { number: '101', type: RoomType.Standard },
        ['number: Ожидается число'],
      ],
      [
        'нулевой номер',
        { number: 0, type: RoomType.Standard },
        ['number: Ожидается положительное целое число'],
      ],
      [
        'дробный номер',
        { number: 1.5, type: RoomType.Standard },
        ['number: Ожидается целое число'],
      ],
      [
        'неизвестный тип',
        { number: 101, type: 'penthouse' },
        ['type: Допустимые значения: standard, comfort, suite'],
      ],
      [
        'hasSeaView не boolean',
        { number: 101, type: RoomType.Standard, hasSeaView: 'yes' },
        ['hasSeaView: Ожидается булево значение'],
      ],
      [
        'лишнее поле',
        { number: 101, type: RoomType.Standard, status: RoomStatus.Deleted },
        ['Unrecognized key: "status"'],
      ],
    ])('возвращает 400: %s', async (_case, dto, messages) => {
      const { body } = await request(testApp.server)
        .post('/rooms')
        .send(dto)
        .expect(400);

      expect(body.message).toEqual(messages);
      expect(await testApp.roomModel.countDocuments()).toBe(0);
    });
  });

  describe('GET /rooms', () => {
    it('возвращает пустой список, если комнат нет', async () => {
      await request(testApp.server).get('/rooms').expect(200).expect([]);
    });

    it('возвращает активные комнаты по возрастанию номера', async () => {
      await seedRoom({ number: 303 });
      await seedRoom({ number: 101 });
      await seedRoom({ number: 202, status: RoomStatus.Deleted });

      const { body } = await request(testApp.server).get('/rooms').expect(200);

      expect(body.map((room: Room) => room.number)).toEqual([101, 303]);
    });
  });

  describe('GET /rooms/:id', () => {
    it('возвращает комнату', async () => {
      const room = await seedRoom({ hasSeaView: true });

      const { body } = await request(testApp.server)
        .get(`/rooms/${room.id}`)
        .expect(200);

      expect(body).toMatchObject({
        _id: room.id,
        number: 101,
        type: RoomType.Standard,
        hasSeaView: true,
        status: RoomStatus.Active,
      });
    });

    it('возвращает 404 для несуществующей комнаты', async () => {
      const { body } = await request(testApp.server)
        .get(`/rooms/${new Types.ObjectId().toString()}`)
        .expect(404);

      expect(body.message).toBe(ROOM_NOT_FOUND);
    });

    it('возвращает 404 для удалённой комнаты', async () => {
      const room = await seedRoom({ status: RoomStatus.Deleted });

      await request(testApp.server).get(`/rooms/${room.id}`).expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      const { body } = await request(testApp.server)
        .get('/rooms/not-an-id')
        .expect(400);

      expect(body.message).toEqual(['Некорректный идентификатор']);
    });
  });

  describe('PATCH /rooms/:id', () => {
    it('меняет только переданные поля', async () => {
      const room = await seedRoom();

      const { body } = await request(testApp.server)
        .patch(`/rooms/${room.id}`)
        .send({ type: RoomType.Suite })
        .expect(200);

      const expected = {
        number: 101,
        type: RoomType.Suite,
        hasSeaView: false,
        status: RoomStatus.Active,
      };
      expect(body).toMatchObject({ _id: room.id, ...expected });
      const saved = await testApp.roomModel.findById(room.id).lean();
      expect(saved).toMatchObject(expected);
    });

    it('возвращает 409, если новый номер занят', async () => {
      await seedRoom({ number: 101 });
      const room = await seedRoom({ number: 102 });

      const { body } = await request(testApp.server)
        .patch(`/rooms/${room.id}`)
        .send({ number: 101 })
        .expect(409);

      expect(body.message).toBe(NUMBER_TAKEN);
      const saved = await testApp.roomModel.findById(room.id).lean();
      expect(saved?.number).toBe(102);
    });

    it('возвращает 404 для несуществующей комнаты', async () => {
      const { body } = await request(testApp.server)
        .patch(`/rooms/${new Types.ObjectId().toString()}`)
        .send({ number: 102 })
        .expect(404);

      expect(body.message).toBe(ROOM_NOT_FOUND);
    });

    it('возвращает 404 для удалённой комнаты', async () => {
      const room = await seedRoom({ status: RoomStatus.Deleted });

      await request(testApp.server)
        .patch(`/rooms/${room.id}`)
        .send({ number: 102 })
        .expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      await request(testApp.server)
        .patch('/rooms/not-an-id')
        .send({ number: 102 })
        .expect(400);
    });

    it.each([
      ['пустое тело', {}, ['Нет полей для обновления']],
      [
        'отрицательный номер',
        { number: -1 },
        ['number: Ожидается положительное целое число'],
      ],
      [
        'неизвестный тип',
        { type: 'penthouse' },
        ['type: Допустимые значения: standard, comfort, suite'],
      ],
      [
        'лишнее поле',
        { status: RoomStatus.Deleted },
        ['Unrecognized key: "status"', 'Нет полей для обновления'],
      ],
    ])('возвращает 400: %s', async (_case, dto, messages) => {
      const room = await seedRoom();

      const { body } = await request(testApp.server)
        .patch(`/rooms/${room.id}`)
        .send(dto)
        .expect(400);

      expect(body.message).toEqual(messages);
      const saved = await testApp.roomModel.findById(room.id).lean();
      expect(saved).toMatchObject({
        number: 101,
        type: RoomType.Standard,
        status: RoomStatus.Active,
      });
    });
  });

  describe('DELETE /rooms/:id', () => {
    const seedBooking = (roomId: Types.ObjectId, status: RoomScheduleStatus) =>
      testApp.roomScheduleModel.create({ roomId, date: '2027-01-10', status });

    it('помечает комнату удалённой, но оставляет запись в базе', async () => {
      const room = await seedRoom();

      await request(testApp.server).delete(`/rooms/${room.id}`).expect(204);

      const saved = await testApp.roomModel.findById(room.id).lean();
      expect(saved?.status).toBe(RoomStatus.Deleted);
    });

    it('удаляет комнату, у которой все бронирования отменены', async () => {
      const room = await seedRoom();
      await seedBooking(room._id, RoomScheduleStatus.Cancelled);

      await request(testApp.server).delete(`/rooms/${room.id}`).expect(204);
    });

    it('возвращает 409, если есть активное бронирование', async () => {
      const room = await seedRoom();
      await seedBooking(room._id, RoomScheduleStatus.Booked);

      const { body } = await request(testApp.server)
        .delete(`/rooms/${room.id}`)
        .expect(409);

      expect(body.message).toBe(HAS_BOOKINGS);
      const saved = await testApp.roomModel.findById(room.id).lean();
      expect(saved?.status).toBe(RoomStatus.Active);
    });

    it('возвращает 404 для несуществующей комнаты', async () => {
      const { body } = await request(testApp.server)
        .delete(`/rooms/${new Types.ObjectId().toString()}`)
        .expect(404);

      expect(body.message).toBe(ROOM_NOT_FOUND);
    });

    it('возвращает 404 для уже удалённой комнаты', async () => {
      const room = await seedRoom({ status: RoomStatus.Deleted });

      await request(testApp.server).delete(`/rooms/${room.id}`).expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      await request(testApp.server).delete('/rooms/not-an-id').expect(400);
    });
  });
});
