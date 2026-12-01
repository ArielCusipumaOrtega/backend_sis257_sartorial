import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtStrategy } from './jwt.strategy';
import { Usuario } from '../../usuarios/entities/usuario.entity';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usuarioRepo: { findOne: jest.Mock };

  beforeEach(async () => {
    usuarioRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: getRepositoryToken(Usuario), useValue: usuarioRepo },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('debe validar y retornar un usuario activo', async () => {
    const user = { id: 1, usuario: 'admin', estado: true, rol: { nombre: 'ADMIN' } };
    usuarioRepo.findOne.mockResolvedValue(user);

    const result = await strategy.validate({ sub: 1 });

    expect(result).toEqual(user);
    expect(usuarioRepo.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      relations: ['rol'],
    });
  });

  it('debe lanzar UnauthorizedException si el usuario no existe o está inactivo', async () => {
    usuarioRepo.findOne.mockResolvedValue({ id: 2, estado: false });

    await expect(strategy.validate({ sub: 2 })).rejects.toThrow(UnauthorizedException);
  });
});
