import { Types } from 'mongoose';
import request from 'supertest';
import {
  RoomScheduleStatus,
  type RoomSchedule,
} from '../src/room-schedules/room-schedule.model.js';
import { RoomStatus, RoomType, type Room } from '../src/rooms/room.model.js';
import { Role } from '../src/users/user.model.js';
import { createTestApp, type TestApp, type TestUser } from './test-app.js';

const BOOKING_NOT_FOUND = 'Бронирование не найдено';
const ROOM_NOT_FOUND = 'Комната не найдена';
const DATE_TAKEN = 'Комната уже забронирована на эту дату';

const DATE = '2027-01-10';
const OTHER_DATE = '2027-01-11';

describe('RoomSchedules (e2e)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterEach(() => testApp.clear());

  afterAll(() => testApp?.close());

  const seedRoom = (data: Partial<Room> = {}) =>
    testApp.roomModel.create({ number: 101, type: RoomType.Standard, ...data });

  const seedBooking = (
    roomId: Types.ObjectId,
    data: Partial<RoomSchedule> = {},
  ) =>
    testApp.roomScheduleModel.create({
      roomId,
      userId: new Types.ObjectId(),
      date: DATE,
      ...data,
    });

  describe('POST /room-schedules', () => {
    it('создаёт бронирование', async () => {
      const room = await seedRoom();

      const { body } = await testApp.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE })
        .expect(201);

      expect(body).toMatchObject({
        roomId: room.id,
        date: DATE,
        status: RoomScheduleStatus.Booked,
      });
      const saved = await testApp.roomScheduleModel.findById(body._id).lean();
      expect(saved).toMatchObject({
        date: DATE,
        status: RoomScheduleStatus.Booked,
      });
      expect(saved?.roomId.toString()).toBe(room.id);
    });

    it('позволяет забронировать дату отменённого бронирования', async () => {
      const room = await seedRoom();
      await seedBooking(room._id, { status: RoomScheduleStatus.Cancelled });

      await testApp.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE })
        .expect(201);
    });

    it('позволяет забронировать разные комнаты на одну дату', async () => {
      const room = await seedRoom({ number: 101 });
      const otherRoom = await seedRoom({ number: 102 });
      await seedBooking(room._id);

      await testApp.api
        .post('/room-schedules')
        .send({ roomId: otherRoom.id, date: DATE })
        .expect(201);
    });

    it('возвращает 409, если комната занята на эту дату', async () => {
      const room = await seedRoom();
      await seedBooking(room._id);

      const { body } = await testApp.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE })
        .expect(409);

      expect(body.message).toBe(DATE_TAKEN);
      expect(await testApp.roomScheduleModel.countDocuments()).toBe(1);
    });

    it('при одновременных запросах создаёт только одно бронирование', async () => {
      const room = await seedRoom();
      const book = () =>
        testApp.api
          .post('/room-schedules')
          .send({ roomId: room.id, date: DATE });

      const responses = await Promise.all([book(), book(), book()]);

      const statuses = responses.map((response) => response.status);
      expect(statuses.sort((a, b) => a - b)).toEqual([201, 409, 409]);
      expect(await testApp.roomScheduleModel.countDocuments()).toBe(1);
    });

    it('возвращает 404, если комнаты не существует', async () => {
      const { body } = await testApp.api
        .post('/room-schedules')
        .send({ roomId: new Types.ObjectId().toString(), date: DATE })
        .expect(404);

      expect(body.message).toBe(ROOM_NOT_FOUND);
      expect(await testApp.roomScheduleModel.countDocuments()).toBe(0);
    });

    it('возвращает 404, если комната удалена', async () => {
      const room = await seedRoom({ status: RoomStatus.Deleted });

      await testApp.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE })
        .expect(404);
    });

    it('возвращает 400 и сообщения валидатора, если тело пустое', async () => {
      const { body } = await testApp.api
        .post('/room-schedules')
        .send({})
        .expect(400);

      expect(body.message).toEqual([
        'roomId: Поле не передано',
        'date: Поле не передано',
      ]);
      expect(await testApp.roomScheduleModel.countDocuments()).toBe(0);
    });

    it.each([
      ['нет даты', { date: undefined }, ['date: Поле не передано']],
      ['нет комнаты', { roomId: undefined }, ['roomId: Поле не передано']],
      [
        'некорректный roomId',
        { roomId: 'not-an-id' },
        ['roomId: Некорректный идентификатор'],
      ],
      [
        'дата в другом формате',
        { date: '10.01.2027' },
        ['date: Ожидается дата в формате YYYY-MM-DD'],
      ],
      [
        'дата со временем',
        { date: '2027-01-10T12:00:00Z' },
        ['date: Ожидается дата в формате YYYY-MM-DD'],
      ],
      [
        'несуществующая дата',
        { date: '2027-02-30' },
        ['date: Ожидается дата в формате YYYY-MM-DD'],
      ],
      [
        'лишнее поле',
        { status: RoomScheduleStatus.Cancelled },
        ['Unrecognized key: "status"'],
      ],
    ])('возвращает 400: %s', async (_case, override, messages) => {
      const room = await seedRoom();

      const { body } = await testApp.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE, ...override })
        .expect(400);

      expect(body.message).toEqual(messages);
      expect(await testApp.roomScheduleModel.countDocuments()).toBe(0);
    });
  });

  describe('GET /room-schedules', () => {
    it('возвращает пустой список, если бронирований нет', async () => {
      await testApp.api.get('/room-schedules').expect(200).expect([]);
    });

    it('возвращает активные бронирования по возрастанию даты', async () => {
      const room = await seedRoom();
      await seedBooking(room._id, { date: '2027-03-01' });
      await seedBooking(room._id, { date: '2027-01-01' });
      await seedBooking(room._id, {
        date: '2027-02-01',
        status: RoomScheduleStatus.Cancelled,
      });

      const { body } = await testApp.api.get('/room-schedules').expect(200);

      expect(body.map((booking: RoomSchedule) => booking.date)).toEqual([
        '2027-01-01',
        '2027-03-01',
      ]);
    });
  });

  describe('GET /room-schedules/:id', () => {
    it('возвращает бронирование', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .get(`/room-schedules/${booking.id}`)
        .expect(200);

      expect(body).toMatchObject({
        _id: booking.id,
        roomId: room.id,
        date: DATE,
        status: RoomScheduleStatus.Booked,
      });
    });

    it('возвращает 404 для несуществующего бронирования', async () => {
      const { body } = await testApp.api
        .get(`/room-schedules/${new Types.ObjectId().toString()}`)
        .expect(404);

      expect(body.message).toBe(BOOKING_NOT_FOUND);
    });

    it('возвращает 404 для отменённого бронирования', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id, {
        status: RoomScheduleStatus.Cancelled,
      });

      await testApp.api.get(`/room-schedules/${booking.id}`).expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      const { body } = await testApp.api
        .get('/room-schedules/not-an-id')
        .expect(400);

      expect(body.message).toEqual(['Некорректный идентификатор']);
    });
  });

  describe('PATCH /room-schedules/:id', () => {
    it('переносит бронирование на другую дату', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send({ date: OTHER_DATE })
        .expect(200);

      expect(body).toMatchObject({
        _id: booking.id,
        roomId: room.id,
        date: OTHER_DATE,
        status: RoomScheduleStatus.Booked,
      });
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.date).toBe(OTHER_DATE);
    });

    it('переносит бронирование в другую комнату', async () => {
      const room = await seedRoom({ number: 101 });
      const otherRoom = await seedRoom({ number: 102 });
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send({ roomId: otherRoom.id })
        .expect(200);

      expect(body).toMatchObject({ roomId: otherRoom.id, date: DATE });
      // В базе должен остаться ObjectId, а не строка: по нему ищутся брони комнаты.
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.roomId).toBeInstanceOf(Types.ObjectId);
      expect(saved?.roomId.toString()).toBe(otherRoom.id);
    });

    it('возвращает 409, если новая дата занята', async () => {
      const room = await seedRoom();
      await seedBooking(room._id, { date: OTHER_DATE });
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send({ date: OTHER_DATE })
        .expect(409);

      expect(body.message).toBe(DATE_TAKEN);
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.date).toBe(DATE);
    });

    it('возвращает 404, если новой комнаты не существует', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send({ roomId: new Types.ObjectId().toString() })
        .expect(404);

      expect(body.message).toBe(ROOM_NOT_FOUND);
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.roomId.toString()).toBe(room.id);
    });

    it('возвращает 404 для несуществующего бронирования', async () => {
      const { body } = await testApp.api
        .patch(`/room-schedules/${new Types.ObjectId().toString()}`)
        .send({ date: OTHER_DATE })
        .expect(404);

      expect(body.message).toBe(BOOKING_NOT_FOUND);
    });

    it('возвращает 404 для отменённого бронирования', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id, {
        status: RoomScheduleStatus.Cancelled,
      });

      await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send({ date: OTHER_DATE })
        .expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      await testApp.api
        .patch('/room-schedules/not-an-id')
        .send({ date: OTHER_DATE })
        .expect(400);
    });

    it.each([
      ['пустое тело', {}, ['Нет полей для обновления']],
      [
        'некорректный roomId',
        { roomId: 'not-an-id' },
        ['roomId: Некорректный идентификатор'],
      ],
      [
        'несуществующая дата',
        { date: '2027-02-30' },
        ['date: Ожидается дата в формате YYYY-MM-DD'],
      ],
      [
        'лишнее поле',
        { status: RoomScheduleStatus.Cancelled },
        ['Unrecognized key: "status"', 'Нет полей для обновления'],
      ],
    ])('возвращает 400: %s', async (_case, dto, messages) => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id);

      const { body } = await testApp.api
        .patch(`/room-schedules/${booking.id}`)
        .send(dto)
        .expect(400);

      expect(body.message).toEqual(messages);
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved).toMatchObject({
        date: DATE,
        status: RoomScheduleStatus.Booked,
      });
    });
  });

  describe('DELETE /room-schedules/:id', () => {
    it('отменяет бронирование, но оставляет запись в базе', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id);

      await testApp.api.delete(`/room-schedules/${booking.id}`).expect(204);

      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.status).toBe(RoomScheduleStatus.Cancelled);
    });

    it('возвращает 404 для несуществующего бронирования', async () => {
      const { body } = await testApp.api
        .delete(`/room-schedules/${new Types.ObjectId().toString()}`)
        .expect(404);

      expect(body.message).toBe(BOOKING_NOT_FOUND);
    });

    it('возвращает 404 для уже отменённого бронирования', async () => {
      const room = await seedRoom();
      const booking = await seedBooking(room._id, {
        status: RoomScheduleStatus.Cancelled,
      });

      await testApp.api.delete(`/room-schedules/${booking.id}`).expect(404);
    });

    it('возвращает 400 для некорректного id', async () => {
      await testApp.api.delete('/room-schedules/not-an-id').expect(400);
    });
  });

  describe('владелец бронирования', () => {
    let owner: TestUser;
    let stranger: TestUser;

    beforeAll(async () => {
      owner = await testApp.signIn(Role.User);
      stranger = await testApp.signIn(Role.User);
    });

    const seedOwnBooking = async () => {
      const room = await seedRoom();
      return seedBooking(room._id, { userId: owner.user._id });
    };

    it('записывает владельцем текущего пользователя', async () => {
      const room = await seedRoom();

      const { body } = await owner.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE })
        .expect(201);

      expect(body.userId).toBe(owner.user.id);
      const saved = await testApp.roomScheduleModel.findById(body._id).lean();
      expect(saved?.userId.toString()).toBe(owner.user.id);
    });

    it('не принимает userId в теле запроса', async () => {
      const room = await seedRoom();

      await owner.api
        .post('/room-schedules')
        .send({ roomId: room.id, date: DATE, userId: stranger.user.id })
        .expect(400);
    });

    it('показывает пользователю только его брони, а admin все', async () => {
      const own = await seedOwnBooking();
      await seedBooking(own.roomId, {
        userId: stranger.user._id,
        date: OTHER_DATE,
      });

      const forOwner = await owner.api.get('/room-schedules').expect(200);
      const forAdmin = await testApp.api.get('/room-schedules').expect(200);

      expect(forOwner.body).toHaveLength(1);
      expect(forOwner.body[0]._id).toBe(own.id);
      expect(forAdmin.body).toHaveLength(2);
    });

    it('отдаёт владельцу его бронь, а другому пользователю 404', async () => {
      const booking = await seedOwnBooking();

      await owner.api.get(`/room-schedules/${booking.id}`).expect(200);
      const { body } = await stranger.api
        .get(`/room-schedules/${booking.id}`)
        .expect(404);

      expect(body.message).toBe(BOOKING_NOT_FOUND);
    });

    it('не даёт другому пользователю отменить чужую бронь', async () => {
      const booking = await seedOwnBooking();

      await stranger.api.delete(`/room-schedules/${booking.id}`).expect(404);
      const saved = await testApp.roomScheduleModel.findById(booking.id).lean();
      expect(saved?.status).toBe(RoomScheduleStatus.Booked);

      await owner.api.delete(`/room-schedules/${booking.id}`).expect(204);
    });
  });

  describe('GET /room-schedules/statistics', () => {
    const MONTH = '2027-01';

    it('возвращает пустой список, если активных комнат нет', async () => {
      await testApp.api
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(200)
        .expect([]);
    });

    it('считает дни бронирования по каждой комнате за месяц', async () => {
      const popular = await seedRoom({ number: 101 });
      const quiet = await seedRoom({ number: 102 });
      await seedRoom({ number: 103 });
      await seedBooking(popular._id, { date: '2027-01-01' });
      await seedBooking(popular._id, { date: '2027-01-31' });
      await seedBooking(quiet._id, { date: '2027-01-15' });

      const { body } = await testApp.api
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(200);

      expect(body).toEqual([
        { roomNumber: 101, bookedDays: 2 },
        { roomNumber: 102, bookedDays: 1 },
        { roomNumber: 103, bookedDays: 0 },
      ]);
    });

    it('не учитывает отменённые брони и брони других месяцев', async () => {
      const room = await seedRoom({ number: 101 });
      await seedBooking(room._id, { date: '2026-12-31' });
      await seedBooking(room._id, { date: '2027-01-10' });
      await seedBooking(room._id, {
        date: '2027-01-11',
        status: RoomScheduleStatus.Cancelled,
      });
      await seedBooking(room._id, { date: '2027-02-01' });

      const { body } = await testApp.api
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(200);

      expect(body).toEqual([{ roomNumber: 101, bookedDays: 1 }]);
    });

    it('не включает удалённые комнаты', async () => {
      await seedRoom({ number: 101, status: RoomStatus.Deleted });
      const active = await seedRoom({ number: 102 });
      await seedBooking(active._id, { date: '2027-01-10' });

      const { body } = await testApp.api
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(200);

      expect(body).toEqual([{ roomNumber: 102, bookedDays: 1 }]);
    });

    it('считает декабрь отдельно от января следующего года', async () => {
      const room = await seedRoom({ number: 101 });
      await seedBooking(room._id, { date: '2026-12-31' });
      await seedBooking(room._id, { date: '2027-01-01' });

      const { body } = await testApp.api
        .get('/room-schedules/statistics')
        .query({ month: '2026-12' })
        .expect(200);

      expect(body).toEqual([{ roomNumber: 101, bookedDays: 1 }]);
    });

    it('возвращает 403 для роли user', async () => {
      const { api } = await testApp.signIn(Role.User);

      await api
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(403);
    });

    it('возвращает 401 без токена', async () => {
      await request(testApp.server)
        .get('/room-schedules/statistics')
        .query({ month: MONTH })
        .expect(401);
    });

    it.each([
      ['месяц не передан', undefined, ['month: Поле не передано']],
      [
        'месяц без ведущего нуля',
        '2027-1',
        ['month: Ожидается месяц в формате YYYY-MM'],
      ],
      [
        'дата вместо месяца',
        '2027-01-10',
        ['month: Ожидается месяц в формате YYYY-MM'],
      ],
      [
        'несуществующий месяц',
        '2027-13',
        ['month: Ожидается месяц в формате YYYY-MM'],
      ],
    ])('возвращает 400: %s', async (_case, month, messages) => {
      const { body } = await testApp.api
        .get('/room-schedules/statistics')
        .query(month === undefined ? {} : { month })
        .expect(400);

      expect(body.message).toEqual(messages);
    });
  });
});
