import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProveedoresService } from './proveedores.service';
import { Proveedor } from './entities/proveedor.entity';

describe('ProveedoresService', () => {
  let service: ProveedoresService;
  let repo: Record<string, jest.Mock>;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
      getMany: jest.fn().mockResolvedValue([{ id: 1, nombre: 'Loro Piana' }]),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 1, nombre: 'Loro Piana' }], 1]),
    };
    repo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ProveedoresService, { provide: getRepositoryToken(Proveedor), useValue: repo }],
    }).compile();

    service = module.get<ProveedoresService>(ProveedoresService);
  });

  it('debe crear un proveedor y validar duplicidad', async () => {
    qb.getOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1, nombre: 'Scabal' });

    const created = await service.create({ nombre: ' Scabal ' } as any);
    expect(created.nombre).toBe('Scabal');

    await expect(service.create({ nombre: 'Scabal' } as any)).rejects.toThrow(BadRequestException);
  });

  it('debe soportar búsqueda paginada y consulta completa', async () => {
    const paginated: any = await service.findAll({ page: 1, limit: 5, search: 'Loro' });
    expect(paginated.total).toBe(1);
    expect(paginated.totalPages).toBe(1);

    const all = await service.findAll(true);
    expect(Array.isArray(all)).toBe(true);
    expect(qb.withDeleted).toHaveBeenCalled();
  });

  it('debe lanzar NotFoundException si no existe y permitir remove/restore', async () => {
    repo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOne(77)).rejects.toThrow(NotFoundException);

    const prov = { id: 1, nombre: 'Scabal', estado: true };
    repo.findOne.mockResolvedValue(prov);
    await service.remove(1);
    expect(prov.estado).toBe(false);

    const restored = await service.restore(1);
    expect(restored.estado).toBe(true);
  });
});
