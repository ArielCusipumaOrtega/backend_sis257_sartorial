import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ComprasService } from './compras.service';
import { Compra } from './entities/compra.entity';
import { Producto } from '../productos/entities/producto.entity';
import { AuditoriaService } from '../auditoria/auditoria.service';

describe('ComprasService', () => {
  let service: ComprasService;
  let compraRepo: Record<string, jest.Mock>;
  let productoRepo: Record<string, jest.Mock>;
  let auditoriaService: { registrar: jest.Mock };
  let queryRunner: any;
  let qb: Record<string, jest.Mock>;
  const usuarioMock: any = { id: 1, nombre: 'Ariel', apellido: 'Cusipuma' };

  beforeEach(async () => {
    qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 1, total: 5000 }], 1]),
    };
    compraRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    productoRepo = {};
    auditoriaService = { registrar: jest.fn().mockResolvedValue({}) };

    queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager: {
        findOne: jest.fn(),
        create: jest.fn((_entity, dto) => dto),
        save: jest.fn((entity) => Promise.resolve({ id: 10, ...entity })),
      },
    };

    const dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ComprasService,
        { provide: getRepositoryToken(Compra), useValue: compraRepo },
        { provide: getRepositoryToken(Producto), useValue: productoRepo },
        { provide: DataSource, useValue: dataSource },
        { provide: AuditoriaService, useValue: auditoriaService },
      ],
    }).compile();

    service = module.get<ComprasService>(ComprasService);
  });

  it('debe rechazar compras sin detalles o con prendas duplicadas', async () => {
    await expect(service.create({ proveedorId: 1, detalles: [] } as any, usuarioMock)).rejects.toThrow(
      BadRequestException,
    );

    await expect(
      service.create(
        {
          proveedorId: 1,
          detalles: [
            { productoId: 1, cantidad: 2, precio: 100 },
            { productoId: 1, cantidad: 3, precio: 100 },
          ],
        } as any,
        usuarioMock,
      ),
    ).rejects.toThrow('No se puede repetir la misma prenda');
  });

  it('debe hacer rollback si alguna prenda del lote no existe', async () => {
    queryRunner.manager.findOne.mockResolvedValueOnce(null);

    await expect(
      service.create(
        { proveedorId: 1, detalles: [{ productoId: 99, cantidad: 5, precio: 300 }] } as any,
        usuarioMock,
      ),
    ).rejects.toThrow('no existe en el catálogo');

    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('debe registrar la compra transaccionalmente, incrementar stock y auditar', async () => {
    const prod = { id: 1, stock: 5, precioCompra: 200 };
    queryRunner.manager.findOne.mockResolvedValue(prod);
    compraRepo.findOne.mockResolvedValue({ id: 10, total: 1500 });

    const res = await service.create(
      {
        proveedorId: 2,
        observaciones: 'Lote otoño',
        detalles: [{ productoId: 1, cantidad: 5, precio: 300 }],
      } as any,
      usuarioMock,
    );

    expect(prod.stock).toBe(10);
    expect(prod.precioCompra).toBe(300);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(auditoriaService.registrar).toHaveBeenCalled();
    expect(res.total).toBe(1500);
  });

  it('debe listar paginado, eliminar y restaurar compras', async () => {
    const paginated: any = await service.findAll({ page: 1, limit: 10, search: 'Loro' });
    expect(paginated.total).toBe(1);

    compraRepo.findOne.mockResolvedValue({ id: 10, total: 1500 });
    await service.remove(10, usuarioMock);
    expect(compraRepo.softRemove).toHaveBeenCalled();

    await service.restore(10, usuarioMock);
    expect(compraRepo.restore).toHaveBeenCalledWith(10);

    compraRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
