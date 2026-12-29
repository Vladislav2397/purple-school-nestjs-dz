import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../users/user.model.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

class TestController {
  @Roles(Role.Admin)
  adminOnly() {}

  @Roles(Role.User, Role.Admin)
  shared() {}

  open() {}
}

function contextFor(
  method: keyof TestController,
  user?: { role: Role },
): ExecutionContext {
  return {
    getHandler: () => TestController.prototype[method],
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('пропускает метод без декоратора ролей', () => {
    expect(guard.canActivate(contextFor('open'))).toBe(true);
  });

  it.each([Role.User, Role.Admin])('пропускает разрешённую роль %s', (role) => {
    expect(guard.canActivate(contextFor('shared', { role }))).toBe(true);
  });

  it('запрещает доступ роли, которой нет в списке', () => {
    expect(
      guard.canActivate(contextFor('adminOnly', { role: Role.User })),
    ).toBe(false);
  });

  it('запрещает доступ, если пользователя нет в запросе', () => {
    expect(guard.canActivate(contextFor('adminOnly'))).toBe(false);
  });
});
