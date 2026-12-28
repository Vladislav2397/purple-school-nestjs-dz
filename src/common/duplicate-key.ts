import { ConflictException } from '@nestjs/common';
import { mongo } from 'mongoose';

const DUPLICATE_KEY_CODE = 11000;

// Нарушение уникального индекса превращаем в 409, остальные ошибки не меняем.
export function duplicateKeyToConflict(
  error: unknown,
  message: string,
): unknown {
  if (
    error instanceof mongo.MongoServerError &&
    error.code === DUPLICATE_KEY_CODE
  ) {
    return new ConflictException(message);
  }
  return error;
}
