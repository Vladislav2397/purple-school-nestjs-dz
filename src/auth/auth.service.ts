import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { Role, type UserDocument } from '../users/user.model.js';
import { UsersService } from '../users/users.service.js';
import type { LoginDto, RegisterDto } from './auth.schemas.js';
import type { AuthResponse, JwtPayload } from './auth.types.js';

// Хеш случайного пароля с той же стоимостью, что и у настоящих.
// С ним сверяется пароль для неизвестного email, чтобы по времени ответа
// нельзя было узнать, зарегистрирован ли адрес.
const DUMMY_HASH =
  '$2b$10$lsAXMLLTSb3888RtwhueEOTCew0M1kG/CA.OPp3UJBuuBs4Lt7IHi';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const user = await this.usersService.create({ ...dto, role: Role.User });
    return this.issueToken(user);
  }

  async login({ email, password }: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findCredentials(email);
    const isValid = await compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !isValid) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    return this.issueToken(user);
  }

  private async issueToken(user: UserDocument): Promise<AuthResponse> {
    const payload: JwtPayload = { sub: user._id.toString() };
    return { accessToken: await this.jwtService.signAsync(payload) };
  }
}
