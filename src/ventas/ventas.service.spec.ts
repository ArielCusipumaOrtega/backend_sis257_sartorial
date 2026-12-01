import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { VentasService } from './ventas.service';
import { Venta } from './entities/venta.entity';
import { DetalleVenta } from '../detalles-venta/entities/detalle-venta.entity';
import { Producto } from '../productos/entities/producto.entity';
import { Pago } from '../pagos/entities/pago.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Caja } from '../cajas/entities/caja.entity';
import { Delivery } from './entities/delivery.entity';
import { MetodoPago } from '../metodos-pago/entities/metodo-pago.entity';
import { ComboProducto } from '../productos/entities/combo-producto.entity';
import { AuditoriaService } from '../auditoria/auditoria.service';

describe('VentasService', () => {
  let service: VentasService;
  let ventaRepo: Record<string, jest.Mock>;
  let productoRepo: Record<string, jest.Mock>;
  let auditoriaService: { registrar: jest.Mock };
  let queryRunner: any;
  let ventaQb: Record<string, jest.Mock>;
  let prodQb: Record<string, jest.Mock>;
  const usuarioMock: any = { id: 2, nombre: 'Mauricio', apellido: 'Castillo', correo: 'm@sartorial.com' };

  beforeEach(async () => {
    ventaQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getCount: jest.fn().mockResolvedValue(4),
      getRawMany: jest.fn().mockResolvedValue([{ mes: '12', total: '4500.50', cantidad: '3' }]),
    };
    prodQb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: 1, stock: 1, stockMinimo: 3 }]),
    };

    ventaRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(ventaQb),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    productoRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(prodQb),
    };
    auditoriaService = { registrar: jest.fn().mockResolvedValue({}) };

    queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager: {
        findOne: jest.fn(),
        find: jest.fn().mockResolvedValue([]),
        create: jest.fn((_entity, dto) => dto),
        save: jest.fn((entity) => Promise.resolve({ id: 100, ...entity })),
        decrement: jest.fn().mockResolvedValue({ affected: 1 }),
        increment: jest.fn().mockResolvedValue({ affected: 1 }),
      },
    };

    const dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VentasService,
        { provide: getRepositoryToken(Venta), useValue: ventaRepo },
        { provide: getRepositoryToken(DetalleVenta), useValue: {} },
        { provide: getRepositoryToken(Producto), useValue: productoRepo },
        { provide: getRepositoryToken(Pago), useValue: {} },
        { provide: getRepositoryToken(Cliente), useValue: {} },
        { provide: DataSource, useValue: dataSource },
        { provide: AuditoriaService, useValue: auditoriaService },
      ],
    }).compile();

    service = module.get<VentasService>(VentasService);
  });

  describe('create', () => {
    it('debe rechazar pedidos vacíos o compras ONLINE_WEB sin autenticación', async () => {
      await expect(service.create({ detalles: [] } as any, usuarioMock)).rejects.toThrow(
        BadRequestException,
      );

      await expect(
        service.create(
          { canal: 'ONLINE_WEB', detalles: [{ productoId: 1, cantidad: 1, precio: 500 }] } as any,
          null,
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe hacer rollback si el stock es insuficiente', async () => {
      queryRunner.manager.findOne.mockImplementation(async (entity: any) => {
        if (entity === Caja) return null;
        if (entity === Producto) return { id: 1, nombre: 'Traje Zegna', stock: 1, esCombo: false };
        return null;
      });

      await expect(
        service.create(
          { clienteId: 5, detalles: [{ productoId: 1, cantidad: 3, precio: 2500 }] } as any,
          usuarioMock,
        ),
      ).rejects.toThrow('Stock insuficiente');

      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('debe crear venta con delivery, descontar stock y sumar pagos en la caja activa', async () => {
      const cajaActiva = { id: 7, estado: 'Abierta', ventasEfectivo: 0, ventasTarjeta: 0, ventasQr: 0 };
      queryRunner.manager.findOne.mockImplementation(async (entity: any) => {
        if (entity === Caja) return cajaActiva;
        if (entity === Producto) return { id: 1, nombre: 'Esmóquin', stock: 5, esCombo: false };
        if (entity === MetodoPago) return { id: 1, nombre: 'Efectivo' };
        return null;
      });
      ventaRepo.findOne.mockResolvedValue({ id: 100, total: 3000, tipoEntrega: 'Delivery' });

      const result = await service.create(
        {
          clienteId: 5,
          tipoEntrega: 'Delivery',
          direccion: 'Plaza 25 de Mayo #40',
          detalles: [{ productoId: 1, cantidad: 2, precio: 1500, talla: '40R' }],
          pagos: [{ metodoPagoId: 1, monto: 3000 }],
        } as any,
        usuarioMock,
      );

      expect(queryRunner.manager.create).toHaveBeenCalledWith(
        Delivery,
        expect.objectContaining({ direccion: 'Plaza 25 de Mayo #40', estado: 'Pendiente' }),
      );
      expect(queryRunner.manager.decrement).toHaveBeenCalledWith(Producto, { id: 1 }, 'stock', 2);
      expect(cajaActiva.ventasEfectivo).toBe(3000);
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(auditoriaService.registrar).toHaveBeenCalled();
      expect(result.id).toBe(100);
    });
  });

  describe('cancelar y plazo de 7 días', () => {
    it('debe rechazar cancelación si ya está cancelada o superó los 7 días', async () => {
      ventaRepo.findOne.mockResolvedValueOnce({ id: 1, estado: 'Cancelada', fecha: new Date() });
      await expect(service.cancelar(1, usuarioMock)).rejects.toThrow('ya se encuentra cancelada');

      const hace10Dias = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      ventaRepo.findOne.mockResolvedValueOnce({ id: 2, estado: 'Confirmada', fecha: hace10Dias, detalles: [] });
      await expect(service.cancelar(2, usuarioMock)).rejects.toThrow('7 días posteriores');
    });

    it('debe revertir stock de prendas normales y combos al cancelar una venta reciente', async () => {
      const venta = {
        id: 3,
        estado: 'Confirmada',
        fecha: new Date(),
        detalles: [
          { productoId: 1, cantidad: 2, producto: { id: 1, esCombo: false } },
          { productoId: 10, cantidad: 1, producto: { id: 10, esCombo: true } },
        ],
      };
      ventaRepo.findOne.mockResolvedValue(venta);
      queryRunner.manager.find.mockResolvedValue([{ productoId: 2, cantidad: 1 }]);

      const cancelled = await service.cancelar(3, usuarioMock);

      expect(queryRunner.manager.increment).toHaveBeenCalledWith(Producto, { id: 1 }, 'stock', 2);
      expect(queryRunner.manager.increment).toHaveBeenCalledWith(Producto, { id: 2 }, 'stock', 1);
      expect(cancelled.estado).toBe('Cancelada');
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });
  });

  describe('estadísticas y consulta', () => {
    it('debe retornar estadísticas mensuales para los 12 meses del año', async () => {
      const stats = await service.getEstadisticasMensuales(2026);

      expect(stats.year).toBe(2026);
      expect(stats.labels).toHaveLength(12);
      expect(stats.totales[11]).toBe(4500.5);
      expect(stats.cantidades[11]).toBe(3);
      expect(stats.totales[0]).toBe(0);
    });

    it('debe retornar KPIs en getEstadisticas incluyendo alertas de stock bajo', async () => {
      ventaQb.getMany.mockResolvedValue([{ total: 1000, fecha: new Date() }]);

      const stats = await service.getEstadisticas();

      expect(stats.ventasHoyMonto).toBe(1000);
      expect(stats.totalTransacciones).toBe(4);
      expect(stats.alertasStockBajo).toBe(1);
      expect(stats.ventasSemanales).toHaveLength(7);
    });

    it('debe lanzar NotFoundException si no existe la venta', async () => {
      ventaRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });
});
