import request from 'supertest';
import { RoomType } from '../src/rooms/room.model.js';
import { Role } from '../src/users/user.model.js';
import { createTestApp, type TestApp } from './test-app.js';

const USER = {
  email: 'ivan@example.com',
  password: 'secret-pass',
  name: 'Иван',
  phone: '+79991234567',
};
const CREDENTIALS = { email: USER.email, password: USER.password };

describe('Auth (e2e)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.clear();
    await testApp.userModel.deleteMany({});
  });

  afterAll(() => testApp?.close());

  const register = (dto: object = USER) =>
    request(testApp.server).post('/auth/register').send(dto);
  const login = (dto: object = CREDENTIALS) =>
    request(testApp.server).post('/auth/login').send(dto);

  describe('POST /auth/register', () => {
    it('создаёт пользователя с ролью user и хеширует пароль', async () => {
      const { body } = await register().expect(201);

      expect(body.accessToken).toEqual(expect.any(String));
      const saved = await testApp.userModel
        .findOne({ email: USER.email })
        .select('+password')
        .lean();
      expect(saved).toMatchObject({
        name: USER.name,
        phone: USER.phone,
        role: Role.User,
      });
      expect(saved?.password).toMatch(/^\$2[aby]\$/);
    });

    it('возвращает 400 при попытке задать роль', async () => {
      await register({ ...USER, role: Role.Admin }).expect(400);
      expect(await testApp.userModel.countDocuments()).toBe(0);
    });

    it('возвращает 409 для занятого email в другом регистре', async () => {
      await register().expect(201);
      await register({ ...USER, email: 'IVAN@example.com' }).expect(409);
    });
  });

  describe('POST /auth/login', () => {
    it('выдаёт токен, с которым доступен свой профиль', async () => {
      await register().expect(201);

      const { body } = await login().expect(200);
      const profile = await request(testApp.server)
        .get('/users/me')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(200);

      expect(profile.body).toMatchObject({
        email: USER.email,
        name: USER.name,
        phone: USER.phone,
        role: Role.User,
      });
      expect(profile.body).not.toHaveProperty('password');
    });

    it('одинаково отвечает на неверный пароль и неизвестный email', async () => {
      await register().expect(201);

      const wrongPassword = await login({
        ...CREDENTIALS,
        password: 'wrong-pass',
      }).expect(401);
      const unknownEmail = await login({
        ...CREDENTIALS,
        email: 'nobody@example.com',
      }).expect(401);

      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });
  });

  describe('доступ по ролям', () => {
    it('возвращает 401 без токена и с неверным токеном', async () => {
      await request(testApp.server).get('/users/me').expect(401);
      await request(testApp.server)
        .get('/users/me')
        .set('Authorization', 'Bearer invalid')
        .expect(401);
    });

    it('возвращает 401, если пользователь удалён', async () => {
      const { user, api } = await testApp.signIn(Role.User);
      await testApp.userModel.deleteOne({ _id: user._id });

      await api.get('/users/me').expect(401);
    });

    it('запрещает роли user управлять комнатами и пользователями', async () => {
      const { user, api } = await testApp.signIn(Role.User);
      const room = await testApp.roomModel.create({
        number: 101,
        type: RoomType.Standard,
      });

      await api
        .post('/rooms')
        .send({ number: 102, type: RoomType.Standard })
        .expect(403);
      await api.patch(`/rooms/${room.id}`).send({ number: 102 }).expect(403);
      await api.delete(`/rooms/${room.id}`).expect(403);
      await api.post('/users').send(USER).expect(403);
      await api.get(`/users/${user.id}`).expect(403);
      await api.get(`/users/email/${user.email}`).expect(403);
      await api
        .get('/room-schedules/statistics')
        .query({ month: '2027-01' })
        .expect(403);
      await api.get('/rooms').expect(200);
    });

    it.each([Role.User, Role.Admin])(
      'разрешает роли %s бронировать и отменять бронь',
      async (role) => {
        const { api } = await testApp.signIn(role);
        const room = await testApp.roomModel.create({
          number: 101,
          type: RoomType.Standard,
        });

        const { body } = await api
          .post('/room-schedules')
          .send({ roomId: room.id, date: '2027-01-10' })
          .expect(201);
        await api.delete(`/room-schedules/${body._id}`).expect(204);
      },
    );

    it('разрешает admin создавать и искать пользователей', async () => {
      const { api } = await testApp.signIn(Role.Admin);

      const { body } = await api
        .post('/users')
        .send({ ...USER, role: Role.Admin })
        .expect(201);
      expect(body).toMatchObject({ email: USER.email, role: Role.Admin });
      expect(body).not.toHaveProperty('password');

      const byId = await api.get(`/users/${body._id}`).expect(200);
      const byEmail = await api.get(`/users/email/${USER.email}`).expect(200);
      expect(byId.body._id).toBe(body._id);
      expect(byEmail.body._id).toBe(body._id);
      expect(byEmail.body).not.toHaveProperty('password');
    });
  });
});
