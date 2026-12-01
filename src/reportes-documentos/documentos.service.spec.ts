import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DocumentosService } from './documentos.service';
import { Venta } from '../ventas/entities/venta.entity';
import { DetalleVenta } from '../detalles-venta/entities/detalle-venta.entity';
import { Producto } from '../productos/entities/producto.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Compra } from '../compras/entities/compra.entity';
import { Caja } from '../cajas/entities/caja.entity';
import { Pago } from '../pagos/entities/pago.entity';

describe('DocumentosService', () => {
  let service: DocumentosService;
  let ventaRepo: Record<string, jest.Mock>;
  let productoRepo: Record<string, jest.Mock>;
  let compraRepo: Record<string, jest.Mock>;
  let cajaRepo: Record<string, jest.Mock>;

  const ventaSample: any = {
    id: 1,
    codigoComprobante: 'TKT-123456',
    fecha: new Date('2026-12-01T10:00:00Z'),
    canal: 'POS_TIENDA',
    estado: 'Confirmada',
    total: 2500,
    tipoEntrega: 'Tienda',
    cliente: { nombre: 'Carlos', apellido: 'Roca', ciNit: '4567890' },
    usuario: { nombre: 'Mauricio', apellido: 'Castillo' },
    detalles: [
      {
        productoId: 1,
        cantidad: 1,
        precio: 2500,
        subtotal: 2500,
        talla: '40R',
        producto: {
          id: 1,
          codigo: 'TRJ-001',
          nombre: 'Traje Super 150s',
          precioCompra: 1500,
          precioVenta: 2500,
          talla: '40R',
          corte: 'Tailored Fit',
          categoria: { nombre: 'Trajes' },
        },
      },
    ],
    pagos: [{ monto: 2500, metodoPago: { nombre: 'Efectivo' } }],
  };

  const makeQb = (items: any[] = [], raw: any[] = []) => ({
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(items),
    getRawMany: jest.fn().mockResolvedValue(raw),
  });

  beforeEach(async () => {
    ventaRepo = {
      findOne: jest.fn().mockResolvedValue(ventaSample),
      createQueryBuilder: jest.fn(() =>
        makeQb([ventaSample], [{ anio: '2026', mes: '12', total: '2500', cantidad: '1' }]),
      ),
    };
    productoRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 1,
          codigo: 'TRJ-001',
          nombre: 'Traje Super 150s',
          talla: '40R',
          color: 'Azul',
          corte: 'Tailored Fit',
          stock: 2,
          stockMinimo: 3,
          precioCompra: 1500,
          precioVenta: 2500,
          estado: true,
          categoria: { nombre: 'Trajes' },
          marca: { nombre: 'Canali' },
          proveedor: { nombre: 'Loro Piana' },
        },
      ]),
    };
    compraRepo = {
      createQueryBuilder: jest.fn(() =>
        makeQb([
          {
            id: 1,
            fecha: new Date('2026-11-30T10:00:00Z'),
            total: 3000,
            observaciones: 'Reposición',
            proveedor: { nombre: 'Loro Piana' },
            usuario: { nombre: 'Ariel', apellido: 'Cusipuma' },
            detalles: [{ cantidad: 2 }],
          },
        ]),
      ),
    };
    cajaRepo = {
      createQueryBuilder: jest.fn(() =>
        makeQb([
          {
            id: 1,
            fechaApertura: new Date('2026-12-01T08:00:00Z'),
            fechaCierre: new Date('2026-12-01T14:00:00Z'),
            montoApertura: 500,
            ventasEfectivo: 2500,
            ventasTarjeta: 0,
            ventasQr: 0,
            montoCierre: 3000,
            diferencia: 0,
            estado: 'Cerrada',
            usuario: { nombre: 'Mauricio', apellido: 'Castillo' },
          },
        ]),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentosService,
        { provide: getRepositoryToken(Venta), useValue: ventaRepo },
        { provide: getRepositoryToken(DetalleVenta), useValue: {} },
        { provide: getRepositoryToken(Producto), useValue: productoRepo },
        { provide: getRepositoryToken(Cliente), useValue: {} },
        { provide: getRepositoryToken(Compra), useValue: compraRepo },
        { provide: getRepositoryToken(Caja), useValue: cajaRepo },
        { provide: getRepositoryToken(Pago), useValue: {} },
      ],
    }).compile();

    service = module.get<DocumentosService>(DocumentosService);
  });

  it('debe rechazar rangos de fecha inválidos o invertidos', async () => {
    await expect(service.obtenerResumenComercial({ desde: 'fecha-invalida' })).rejects.toThrow(
      BadRequestException,
    );

    await expect(
      service.obtenerResumenComercial({ desde: '2026-12-10', hasta: '2026-12-01' }),
    ).rejects.toThrow('no puede ser mayor a la fecha final');
  });

  it('debe calcular correctamente los KPIs en obtenerResumenComercial', async () => {
    const resumen = await service.obtenerResumenComercial({
      desde: '2026-11-01',
      hasta: '2026-12-31',
    });

    expect(resumen.kpis.ingresosNetos).toBe(2500);
    expect(resumen.kpis.costoEstimado).toBe(1500);
    expect(resumen.kpis.utilidadEstimada).toBe(1000);
    expect(resumen.kpis.margenPorcentaje).toBe(40);
    expect(resumen.kpis.stockCriticoCount).toBe(1);
    expect(resumen.topProductos).toHaveLength(1);
  });

  it('debe generar un Buffer PDF válido para ticket térmico y factura A4', async () => {
    const ticket = await service.generarTicketTermico(1);
    expect(Buffer.isBuffer(ticket)).toBe(true);
    expect(ticket.subarray(0, 4).toString()).toBe('%PDF');

    const factura = await service.generarFacturaA4(1);
    expect(Buffer.isBuffer(factura)).toBe(true);
    expect(factura.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('debe lanzar NotFoundException si la venta no existe al generar PDF', async () => {
    ventaRepo.findOne.mockResolvedValue(null);

    await expect(service.generarTicketTermico(999)).rejects.toThrow(NotFoundException);
    await expect(service.generarFacturaA4(999)).rejects.toThrow(NotFoundException);
  });

  it('debe generar reporte ejecutivo PDF y archivos Excel válidos', async () => {
    const ejecutivo = await service.generarReporteEjecutivoPdf();
    expect(ejecutivo.subarray(0, 4).toString()).toBe('%PDF');

    const ventasXlsx = await service.exportarVentasExcel();
    const invXlsx = await service.exportarInventarioExcel(false);
    const comprasXlsx = await service.exportarComprasExcel();
    const cajasXlsx = await service.exportarCajasExcel();

    // XLSX son archivos ZIP que comienzan con 'PK'
    expect(ventasXlsx.subarray(0, 2).toString()).toBe('PK');
    expect(invXlsx.subarray(0, 2).toString()).toBe('PK');
    expect(comprasXlsx.subarray(0, 2).toString()).toBe('PK');
    expect(cajasXlsx.subarray(0, 2).toString()).toBe('PK');
  });

  it('debe retornar estadísticas mensuales en obtenerEstadisticasMensuales', async () => {
    const res = await service.obtenerEstadisticasMensuales(2026);
    expect(res.year).toBe(2026);
    expect(res.labels).toHaveLength(12);
    expect(res.totales[11]).toBe(2500);
  });
});
