import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: { getAllAndOverride: jest.Mock };

  const buildContext = (user?: any): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('debe permitir acceso si la ruta no requiere roles', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(buildContext())).toBe(true);
  });

  it('debe lanzar ForbiddenException si no hay usuario o rol en la petición', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(() => guard.canActivate(buildContext(null))).toThrow(ForbiddenException);
  });

  it('debe permitir acceso si el usuario posee uno de los roles requeridos', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN', 'VENDEDOR']);
    expect(guard.canActivate(buildContext({ rol: { nombre: 'VENDEDOR' } }))).toBe(true);
  });

  it('debe denegar acceso si el rol del usuario no está autorizado', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(() => guard.canActivate(buildContext({ rol: { nombre: 'CLIENTE' } }))).toThrow(
      'Rol CLIENTE no autorizado para esta acción',
    );
  });
});
