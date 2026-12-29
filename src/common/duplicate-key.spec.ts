import { ConflictException } from '@nestjs/common';
import { mongo } from 'mongoose';
import { duplicateKeyToConflict } from './duplicate-key.js';

describe('duplicateKeyToConflict', () => {
  it('превращает нарушение уникального индекса в 409', () => {
    const error = new mongo.MongoServerError({
      message: 'E11000',
      code: 11000,
    });

    const result = duplicateKeyToConflict(error, 'Уже занято');

    expect(result).toBeInstanceOf(ConflictException);
    expect((result as ConflictException).message).toBe('Уже занято');
  });

  it.each([
    [
      'другая ошибка MongoDB',
      new mongo.MongoServerError({ message: 'fail', code: 1 }),
    ],
    ['обычная ошибка', new Error('fail')],
  ])('не меняет остальные ошибки: %s', (_case, error) => {
    expect(duplicateKeyToConflict(error, 'Уже занято')).toBe(error);
  });
});
