import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { objectIdSchema } from '../common/object-id.schema.js';
import { Role, type UserDocument } from './user.model.js';
import {
  createUserSchema,
  emailSchema,
  type CreateUserDto,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(Role.Admin)
  create(@Body({ schema: createUserSchema }) dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  // Объявлен до ':id', иначе Express примет 'me' за идентификатор
  @Get('me')
  @Roles(Role.User, Role.Admin)
  getProfile(@CurrentUser() user: UserDocument) {
    return this.usersService.findById(user._id.toString());
  }

  @Get('email/:email')
  @Roles(Role.Admin)
  findByEmail(@Param('email', { schema: emailSchema }) email: string) {
    return this.usersService.findByEmail(email);
  }

  @Get(':id')
  @Roles(Role.Admin)
  findById(@Param('id', { schema: objectIdSchema }) id: string) {
    return this.usersService.findById(id);
  }
}
