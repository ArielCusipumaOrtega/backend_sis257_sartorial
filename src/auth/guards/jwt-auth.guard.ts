import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(err: any, user: TUser): TUser {
    if (err || !user) {
      if (err instanceof UnauthorizedException && err.message !== 'Unauthorized') {
        throw err;
      }
      throw new UnauthorizedException('No autorizado. Debe iniciar sesión para continuar.');
    }
    return user;
  }
}
