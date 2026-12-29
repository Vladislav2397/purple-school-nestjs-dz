import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Открывает маршрут без токена: по умолчанию AuthGuard закрывает все
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
