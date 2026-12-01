import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MarcasService } from './marcas.service';
import { Marca } from './entities/marca.entity';

describe('MarcasService', () => {
  let service: MarcasService;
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
      providers: [MarcasService, { provide: getRepositoryToken(Marca), useValue: repo }],
    }).compile();

    service = module.get<MarcasService>(MarcasService);
  });

  it('debe crear una marca única y rechazar duplicados', async () => {
    qb.getOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1, nombre: 'Canali' });

    const created = await service.create({ nombre: ' Canali ' } as any);
    expect(created.nombre).toBe('Canali');

    await expect(service.create({ nombre: 'Canali' } as any)).rejects.toThrow(BadRequestException);
  });

  it('debe actualizar, eliminar y restaurar una marca', async () => {
    const marca = { id: 1, nombre: 'Zegna', estado: true };
    repo.findOne.mockResolvedValue(marca);
    qb.getOne.mockResolvedValue(null);

    const updated = await service.update(1, { nombre: 'Ermenegildo Zegna' });
    expect(updated.nombre).toBe('Ermenegildo Zegna');

    await service.remove(1);
    expect(marca.estado).toBe(false);

    const restored = await service.restore(1);
    expect(restored.estado).toBe(true);
  });

  it('debe lanzar NotFoundException si la marca no existe', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(50)).rejects.toThrow(NotFoundException);
  });
});
