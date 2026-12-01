import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Cliente } from '../clientes/entities/cliente.entity';

describe('AuthService', () => {
  let service: AuthService;
  let usuarioRepo: Record<string, jest.Mock>;
  let rolRepo: Record<string, jest.Mock>;
  let clienteRepo: Record<string, jest.Mock>;
  let jwtService: { sign: jest.Mock };

  beforeEach(async () => {
    usuarioRepo = {
      findOne: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(),
    };
    rolRepo = {
      findOne: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(),
    };
    clienteRepo = {
      create: jest.fn((dto) => dto),
      save: jest.fn(),
    };
    jwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(Usuario), useValue: usuarioRepo },
        { provide: getRepositoryToken(Rol), useValue: rolRepo },
        { provide: getRepositoryToken(Cliente), useValue: clienteRepo },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('login', () => {
    it('debe autenticar al usuario y retornar el token JWT', async () => {
      const hashedPassword = await bcrypt.hash('admin123', 4);
      usuarioRepo.findOne.mockResolvedValue({
        id: 1,
        nombre: 'Ariel',
        apellido: 'Cusipuma',
        usuario: 'admin',
        correo: 'admin@sartorial.com',
        password: hashedPassword,
        estado: true,
        rol: { id: 1, nombre: 'ADMIN' },
        cliente: null,
      });

      const result = await service.login({ usuario: 'admin', clave: 'admin123' });

      expect(result.access_token).toBe('mock-jwt-token');
      expect(result.usuario).toBe('admin');
      expect(result.clienteId).toBeNull();
      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 1, usuario: 'admin', rol: 'ADMIN' }),
      );
    });

    it('debe lanzar UnauthorizedException si el usuario no existe', async () => {
      usuarioRepo.findOne.mockResolvedValue(null);

      await expect(service.login({ usuario: 'fantasma', clave: '123' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe lanzar UnauthorizedException si el usuario está inactivo', async () => {
      usuarioRepo.findOne.mockResolvedValue({
        id: 2,
        usuario: 'inactivo',
        estado: false,
        password: 'hash',
      });

      await expect(service.login({ usuario: 'inactivo', clave: '123' })).rejects.toThrow(
        'Usuario inactivo. Contacte al administrador.',
      );
    });

    it('debe lanzar UnauthorizedException si la contraseña es incorrecta', async () => {
      const hashedPassword = await bcrypt.hash('correcta', 4);
      usuarioRepo.findOne.mockResolvedValue({
        id: 1,
        usuario: 'admin',
        estado: true,
        password: hashedPassword,
      });

      await expect(service.login({ usuario: 'admin', clave: 'erronea' })).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('register', () => {
    it('debe rechazar el registro si el usuario o correo ya existe', async () => {
      usuarioRepo.findOne.mockResolvedValue({ id: 5, usuario: 'carlos' });

      await expect(
        service.register({
          nombre: 'Carlos',
          apellido: 'Roca',
          correo: 'carlos@mail.com',
          usuario: 'carlos',
          password: 'password123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe crear el rol CLIENTE si no existe, vincular el perfil de cliente y autenticar', async () => {
      const hashedPass = await bcrypt.hash('secret123', 4);
      usuarioRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 10,
          nombre: 'Luis',
          apellido: 'Mendoza',
          correo: 'luis@mail.com',
          usuario: 'luis',
          password: hashedPass,
          estado: true,
          rol: { id: 3, nombre: 'CLIENTE' },
          cliente: { id: 20 },
        });
      rolRepo.findOne.mockResolvedValue(null);
      rolRepo.save.mockResolvedValue({ id: 3, nombre: 'CLIENTE' });
      usuarioRepo.save.mockResolvedValue({ id: 10, usuario: 'luis' });
      clienteRepo.save.mockResolvedValue({ id: 20, usuarioId: 10 });

      const result = await service.register({
        nombre: 'Luis',
        apellido: 'Mendoza',
        correo: 'luis@mail.com',
        usuario: 'luis',
        password: 'secret123',
      });

      expect(rolRepo.save).toHaveBeenCalled();
      expect(clienteRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ usuarioId: 10, preferenciaTalla: 'M (40)' }),
      );
      expect(result.access_token).toBe('mock-jwt-token');
      expect(result.clienteId).toBe(20);
    });
  });

  describe('getProfile', () => {
    it('debe retornar el perfil del usuario omitiendo el password', async () => {
      usuarioRepo.findOne.mockResolvedValue({
        id: 1,
        nombre: 'Ariel',
        usuario: 'admin',
        password: 'hashed-password',
        rol: { nombre: 'ADMIN' },
      });

      const profile = await service.getProfile(1);

      expect(profile).not.toHaveProperty('password');
      expect(profile.usuario).toBe('admin');
    });

    it('debe lanzar NotFoundException si el usuario no existe', async () => {
      usuarioRepo.findOne.mockResolvedValue(null);

      await expect(service.getProfile(999)).rejects.toThrow(NotFoundException);
    });
  });
});
