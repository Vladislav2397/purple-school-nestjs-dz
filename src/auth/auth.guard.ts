import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { objectIdSchema } from '../common/object-id.schema.js';
import { UsersService } from '../users/users.service.js';
import type { AuthenticatedRequest, JwtPayload } from './auth.types.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    const userId = await this.verifyToken(token);
    try {
      // Роль берём из базы, чтобы её смена действовала сразу
      request.user = await this.usersService.findById(userId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw invalidToken();
      }
      throw error;
    }
    return true;
  }

  private async verifyToken(token: string): Promise<string> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw invalidToken();
    }
    if (!objectIdSchema.safeParse(payload.sub).success) {
      throw invalidToken();
    }
    return payload.sub;
  }
}

function extractToken(request: AuthenticatedRequest): string | undefined {
  const [type, token] = request.headers.authorization?.split(' ') ?? [];
  return type?.toLowerCase() === 'bearer' ? token : undefined;
}

function invalidToken(): UnauthorizedException {
  return new UnauthorizedException('Недействительный или просроченный токен');
}
