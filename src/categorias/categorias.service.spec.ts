import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CategoriasService } from './categorias.service';
import { Categoria } from './entities/categoria.entity';

describe('CategoriasService', () => {
  let service: CategoriasService;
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
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [CategoriasService, { provide: getRepositoryToken(Categoria), useValue: repo }],
    }).compile();

    service = module.get<CategoriasService>(CategoriasService);
  });

  it('debe crear una categoría limpiando espacios', async () => {
    qb.getOne.mockResolvedValue(null);
    const res = await service.create({ nombre: '  Trajes  ', descripcion: 'Alta sastrería' } as any);
    expect(res.nombre).toBe('Trajes');
  });

  it('debe rechazar nombres duplicados al crear o actualizar', async () => {
    qb.getOne.mockResolvedValue({ id: 2, nombre: 'Trajes' });
    await expect(service.create({ nombre: 'Trajes' } as any)).rejects.toThrow(BadRequestException);

    repo.findOne.mockResolvedValue({ id: 1, nombre: 'Blazers' });
    await expect(service.update(1, { nombre: 'Trajes' })).rejects.toThrow(BadRequestException);
  });

  it('debe eliminar lógicamente y restaurar una categoría', async () => {
    const cat = { id: 1, nombre: 'Trajes', estado: true };
    repo.findOne.mockResolvedValue(cat);

    await service.remove(1);
    expect(cat.estado).toBe(false);
    expect(repo.softRemove).toHaveBeenCalledWith(cat);

    const restored = await service.restore(1);
    expect(repo.restore).toHaveBeenCalledWith(1);
    expect(restored.estado).toBe(true);
  });

  it('debe lanzar NotFoundException si no existe la categoría', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });
});
