import request from 'supertest';
import { createTestApp, type TestApp } from './test-app.js';

describe('App (e2e)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(() => testApp?.close());

  it('GET / возвращает приветствие', async () => {
    await request(testApp.server).get('/').expect(200).expect('Hello World!');
  });

  it('GET неизвестного маршрута возвращает 404', async () => {
    await request(testApp.server).get('/unknown').expect(404);
  });
});
