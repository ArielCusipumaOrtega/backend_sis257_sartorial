import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RolesService } from './roles.service';
import { Rol } from './entities/rol.entity';

describe('RolesService', () => {
  let service: RolesService;
  let repo: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = {
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve({ id: 1, ...entity })),
      find: jest.fn(),
      findOne: jest.fn(),
      softRemove: jest.fn((entity) => Promise.resolve(entity)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RolesService, { provide: getRepositoryToken(Rol), useValue: repo }],
    }).compile();

    service = module.get<RolesService>(RolesService);
  });

  it('debe crear un rol correctamente', async () => {
    const res = await service.create({ nombre: 'SUPERVISOR', descripcion: 'Control general' });
    expect(res).toEqual({ id: 1, nombre: 'SUPERVISOR', descripcion: 'Control general' });
  });

  it('debe listar roles con o sin eliminados', async () => {
    repo.find.mockResolvedValue([{ id: 1, nombre: 'ADMIN' }]);
    const res = await service.findAll(true);
    expect(repo.find).toHaveBeenCalledWith({ withDeleted: true });
    expect(res).toHaveLength(1);
  });

  it('debe lanzar NotFoundException cuando no encuentra el rol', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });

  it('debe actualizar y eliminar lógicamente un rol', async () => {
    const rol = { id: 1, nombre: 'VENDEDOR', descripcion: 'Ventas' };
    repo.findOne.mockResolvedValue(rol);

    const updated = await service.update(1, { descripcion: 'Asesor POS' });
    expect(updated.descripcion).toBe('Asesor POS');

    await service.remove(1);
    expect(repo.softRemove).toHaveBeenCalledWith(rol);
  });

  it('debe restaurar un rol eliminado', async () => {
    const rol = { id: 1, nombre: 'VENDEDOR' };
    repo.findOne.mockResolvedValue(rol);

    const restored = await service.restore(1);
    expect(repo.restore).toHaveBeenCalledWith(1);
    expect(restored).toEqual(rol);
  });
});
