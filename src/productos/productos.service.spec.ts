import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProductosService } from './productos.service';
import { Producto } from './entities/producto.entity';
import { ComboProducto } from './entities/combo-producto.entity';
import { AuditoriaService } from '../auditoria/auditoria.service';

describe('ProductosService', () => {
  let service: ProductosService;
  let productoRepo: Record<string, jest.Mock>;
  let comboRepo: Record<string, jest.Mock>;
  let auditoriaService: { registrar: jest.Mock };
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    productoRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    comboRepo = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    auditoriaService = { registrar: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductosService,
        { provide: getRepositoryToken(Producto), useValue: productoRepo },
        { provide: getRepositoryToken(ComboProducto), useValue: comboRepo },
        { provide: AuditoriaService, useValue: auditoriaService },
      ],
    }).compile();

    service = module.get<ProductosService>(ProductosService);
  });

  describe('create', () => {
    it('debe crear un producto válido normalizando el SKU a mayúsculas y registrar auditoría', async () => {
      productoRepo.findOne.mockResolvedValue(null);

      const saved = await service.create({
        codigo: ' trj-001 ',
        nombre: 'Traje Azul Marino',
        precioCompra: 1200,
        precioVenta: 2400,
        stock: 10,
        stockMinimo: 3,
      } as any);

      expect(saved.codigo).toBe('TRJ-001');
      expect(auditoriaService.registrar).toHaveBeenCalledWith(
        'Sistema',
        'CREAR',
        'productos',
        1,
        expect.any(Object),
        undefined,
      );
    });

    it('debe rechazar SKU duplicado, precioVenta < precioCompra y stockMinimo > stock', async () => {
      productoRepo.findOne.mockResolvedValueOnce({ id: 9, codigo: 'TRJ-001' });
      await expect(
        service.create({ codigo: 'TRJ-001', precioCompra: 100, precioVenta: 200, stock: 5 } as any),
      ).rejects.toThrow(BadRequestException);

      productoRepo.findOne.mockResolvedValue(null);
      await expect(
        service.create({ codigo: 'TRJ-002', precioCompra: 500, precioVenta: 400, stock: 5 } as any),
      ).rejects.toThrow('no puede ser menor al precio de compra');

      await expect(
        service.create({ codigo: 'TRJ-003', precioCompra: 100, precioVenta: 200, stock: 2, stockMinimo: 5 } as any),
      ).rejects.toThrow('no puede ser mayor al stock actual');
    });
  });

  describe('findAll y descuentos promocionales', () => {
    it('debe calcular precioFinal cuando la promoción está vigente e ignorarla si expiró', async () => {
      const ayer = new Date(Date.now() - 86400000);
      const manana = new Date(Date.now() + 86400000);
      const pasado = new Date(Date.now() - 172800000);

      qb.getMany.mockResolvedValue([
        {
          id: 1,
          nombre: 'Traje Gala',
          precioVenta: 1000,
          promocion: { estado: true, descuento: 20, fechaInicio: ayer, fechaFin: manana },
        },
        {
          id: 2,
          nombre: 'Camisa Blanca',
          precioVenta: 500,
          promocion: { estado: true, descuento: 30, fechaInicio: pasado, fechaFin: ayer },
        },
      ]);

      const result: any = await service.findAll();

      expect(result[0].descuentoPorcentaje).toBe(20);
      expect(result[0].precioFinal).toBe(800);
      expect(result[1].descuentoPorcentaje).toBe(0);
      expect(result[1].precioFinal).toBe(500);
    });
  });

  describe('createCombo', () => {
    it('debe rechazar combos vacíos, con prendas repetidas o inexistentes', async () => {
      productoRepo.findOne.mockResolvedValue(null);

      await expect(
        service.createCombo({ codigo: 'CMB-1', nombre: 'Outfit', precioVenta: 3000, items: [] } as any),
      ).rejects.toThrow('al menos una prenda componente');

      await expect(
        service.createCombo({
          codigo: 'CMB-1',
          nombre: 'Outfit',
          precioVenta: 3000,
          items: [
            { productoId: 1, cantidad: 1 },
            { productoId: 1, cantidad: 2 },
          ],
        } as any),
      ).rejects.toThrow('No se puede repetir la misma prenda');
    });

    it('debe crear un combo completo con sus componentes', async () => {
      productoRepo.findOne
        .mockResolvedValueOnce(null) // check SKU
        .mockResolvedValueOnce({ id: 2, nombre: 'Traje' }) // check item 1
        .mockResolvedValueOnce({ id: 1, codigo: 'CMB-1', esCombo: true }); // findOne return
      comboRepo.find.mockResolvedValue([{ comboId: 1, productoId: 2, cantidad: 1 }]);

      const combo = await service.createCombo({
        codigo: 'cmb-1',
        nombre: 'Outfit Black Tie',
        precioVenta: 3500,
        items: [{ productoId: 2, cantidad: 1 }],
      } as any);

      expect(comboRepo.save).toHaveBeenCalled();
      expect(combo.comboItems).toHaveLength(1);
    });
  });

  describe('remove y restore', () => {
    it('debe lanzar NotFoundException si no existe el producto', async () => {
      productoRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('debe realizar soft delete y restaurar producto', async () => {
      const prod = { id: 1, nombre: 'Blazer', codigo: 'BLZ-1', estado: true };
      productoRepo.findOne.mockResolvedValue(prod);

      await service.remove(1);
      expect(prod.estado).toBe(false);
      expect(productoRepo.softRemove).toHaveBeenCalled();

      const restored = await service.restore(1);
      expect(restored.estado).toBe(true);
    });
  });
});
