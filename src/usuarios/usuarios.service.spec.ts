import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { UsuariosService } from './usuarios.service';
import { Usuario } from './entities/usuario.entity';

describe('UsuariosService', () => {
  let service: UsuariosService;
  let repo: Record<string, jest.Mock>;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };
    repo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve({ id: 1, ...entity })),
      find: jest.fn(),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UsuariosService, { provide: getRepositoryToken(Usuario), useValue: repo }],
    }).compile();

    service = module.get<UsuariosService>(UsuariosService);
  });

  it('debe crear un usuario normalizado, cifrar la contraseña y omitirla en la respuesta', async () => {
    qb.getOne.mockResolvedValue(null);

    const res = await service.create({
      nombre: '  Juan ',
      apellido: ' Perez ',
      correo: ' JUAN@Test.com ',
      usuario: ' JuanP ',
      password: 'Password123',
      rolId: 2,
    });

    expect(res).not.toHaveProperty('password');
    expect(res.usuario).toBe('juanp');
    expect(res.correo).toBe('juan@test.com');
    expect(res.nombre).toBe('Juan');
  });

  it('debe rechazar creación cuando el nombre de usuario ya existe', async () => {
    qb.getOne.mockResolvedValue({ usuario: 'admin', correo: 'otro@mail.com' });

    await expect(
      service.create({
        nombre: 'A',
        apellido: 'B',
        correo: 'nuevo@mail.com',
        usuario: 'admin',
        password: '123',
        rolId: 1,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe exigir contraseña actual válida y distinta al cambiar password', async () => {
    const hashActual = await bcrypt.hash('actual123', 4);
    repo.findOne.mockResolvedValue({
      id: 1,
      usuario: 'admin',
      correo: 'admin@mail.com',
      password: hashActual,
    });

    await expect(service.update(1, { password: 'nueva123' })).rejects.toThrow(
      'Debe ingresar la contraseña actual para cambiar la contraseña',
    );

    await expect(
      service.update(1, { currentPassword: 'mala', password: 'nueva123' }),
    ).rejects.toThrow('La contraseña actual es incorrecta');

    await expect(
      service.update(1, { currentPassword: 'actual123', password: 'actual123' }),
    ).rejects.toThrow('La nueva contraseña debe ser diferente a la contraseña actual');

    const updated = await service.update(1, {
      currentPassword: 'actual123',
      password: 'nuevaPassword456',
    });
    expect(updated).not.toHaveProperty('password');
  });

  it('debe eliminar lógicamente y restaurar un usuario', async () => {
    const user = { id: 3, usuario: 'vend1', estado: true };
    repo.findOne.mockResolvedValueOnce(user).mockResolvedValueOnce({ ...user, estado: false });

    await service.remove(3);
    expect(user.estado).toBe(false);
    expect(repo.softRemove).toHaveBeenCalledWith(user);

    const restored = await service.restore(3);
    expect(repo.restore).toHaveBeenCalledWith(3);
    expect(restored.estado).toBe(true);
  });

  it('debe lanzar NotFoundException si el usuario no existe', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(404)).rejects.toThrow(NotFoundException);
  });
});
