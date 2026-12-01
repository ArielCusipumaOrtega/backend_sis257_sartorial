import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Venta } from '../ventas/entities/venta.entity';
import { DetalleVenta } from '../detalles-venta/entities/detalle-venta.entity';
import { Producto } from '../productos/entities/producto.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Compra } from '../compras/entities/compra.entity';
import { Caja } from '../cajas/entities/caja.entity';
import { Pago } from '../pagos/entities/pago.entity';
import * as PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import * as ExcelJS from 'exceljs';

export interface ReporteFiltros {
  desde?: string;
  hasta?: string;
  canal?: string;
  estado?: string;
  usuarioId?: number;
  soloStockBajo?: boolean;
}

@Injectable()
export class DocumentosService {
  constructor(
    @InjectRepository(Venta)
    private readonly ventaRepo: Repository<Venta>,
    @InjectRepository(DetalleVenta)
    private readonly detalleVentaRepo: Repository<DetalleVenta>,
    @InjectRepository(Producto)
    private readonly productoRepo: Repository<Producto>,
    @InjectRepository(Cliente)
    private readonly clienteRepo: Repository<Cliente>,
    @InjectRepository(Compra)
    private readonly compraRepo: Repository<Compra>,
    @InjectRepository(Caja)
    private readonly cajaRepo: Repository<Caja>,
    @InjectRepository(Pago)
    private readonly pagoRepo: Repository<Pago>,
  ) {}

  private parsearRangoFechas(desde?: string, hasta?: string): { fechaDesde?: Date; fechaHasta?: Date } {
    let fechaDesde: Date | undefined;
    let fechaHasta: Date | undefined;

    if (desde && desde.trim()) {
      const parsed = new Date(`${desde.trim()}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('La fecha inicial proporcionada no es válida');
      }
      fechaDesde = parsed;
    }

    if (hasta && hasta.trim()) {
      const parsed = new Date(`${hasta.trim()}T23:59:59.999`);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('La fecha final proporcionada no es válida');
      }
      fechaHasta = parsed;
    }

    if (fechaDesde && fechaHasta && fechaDesde.getTime() > fechaHasta.getTime()) {
      throw new BadRequestException('La fecha inicial no puede ser mayor a la fecha final');
    }

    return { fechaDesde, fechaHasta };
  }

  private describirFiltros(filtros: ReporteFiltros): string {
    const partes: string[] = [];
    if (filtros.desde && filtros.hasta) {
      partes.push(`Período: ${filtros.desde} al ${filtros.hasta}`);
    } else if (filtros.desde) {
      partes.push(`Desde: ${filtros.desde}`);
    } else if (filtros.hasta) {
      partes.push(`Hasta: ${filtros.hasta}`);
    } else {
      partes.push('Período: Todo el histórico');
    }

    if (filtros.canal && filtros.canal !== 'TODOS') {
      partes.push(`Canal: ${filtros.canal === 'ONLINE_WEB' ? 'Tienda Virtual' : 'Punto de Venta (POS)'}`);
    }

    if (filtros.estado && filtros.estado !== 'TODAS') {
      partes.push(
        `Estado: ${filtros.estado === 'VALIDAS' ? 'Solo ventas válidas (sin canceladas)' : filtros.estado}`,
      );
    }

    return partes.join('  |  ');
  }

  private async consultarVentasFiltradas(filtros: ReporteFiltros = {}): Promise<Venta[]> {
    const { fechaDesde, fechaHasta } = this.parsearRangoFechas(filtros.desde, filtros.hasta);

    const qb = this.ventaRepo
      .createQueryBuilder('v')
      .leftJoinAndSelect('v.cliente', 'cliente')
      .leftJoinAndSelect('v.usuario', 'usuario')
      .leftJoinAndSelect('v.detalles', 'detalles')
      .leftJoinAndSelect('detalles.producto', 'producto')
      .leftJoinAndSelect('producto.categoria', 'categoria')
      .leftJoinAndSelect('v.pagos', 'pagos')
      .leftJoinAndSelect('pagos.metodoPago', 'metodoPago')
      .orderBy('v.fecha', 'DESC')
      .addOrderBy('v.id', 'DESC');

    if (fechaDesde) {
      qb.andWhere('v.fecha >= :fechaDesde', { fechaDesde });
    }
    if (fechaHasta) {
      qb.andWhere('v.fecha <= :fechaHasta', { fechaHasta });
    }
    if (filtros.canal && filtros.canal !== 'TODOS') {
      qb.andWhere('v.canal = :canal', { canal: filtros.canal });
    }
    if (filtros.usuarioId) {
      qb.andWhere('v.usuarioId = :usuarioId', { usuarioId: filtros.usuarioId });
    }
    if (filtros.estado && filtros.estado !== 'TODAS') {
      if (filtros.estado === 'VALIDAS') {
        qb.andWhere("v.estado != 'Cancelada'");
      } else {
        qb.andWhere('v.estado = :estado', { estado: filtros.estado });
      }
    }

    return qb.getMany();
  }

  private async consultarComprasFiltradas(filtros: ReporteFiltros = {}): Promise<Compra[]> {
    const { fechaDesde, fechaHasta } = this.parsearRangoFechas(filtros.desde, filtros.hasta);

    const qb = this.compraRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.proveedor', 'proveedor')
      .leftJoinAndSelect('c.usuario', 'usuario')
      .leftJoinAndSelect('c.detalles', 'detalles')
      .orderBy('c.fecha', 'DESC')
      .addOrderBy('c.id', 'DESC');

    if (fechaDesde) {
      qb.andWhere('c.fecha >= :fechaDesde', { fechaDesde });
    }
    if (fechaHasta) {
      qb.andWhere('c.fecha <= :fechaHasta', { fechaHasta });
    }

    return qb.getMany();
  }

  private async consultarCajasFiltradas(filtros: ReporteFiltros = {}): Promise<Caja[]> {
    const { fechaDesde, fechaHasta } = this.parsearRangoFechas(filtros.desde, filtros.hasta);

    const qb = this.cajaRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.usuario', 'usuario')
      .orderBy('c.fechaApertura', 'DESC')
      .addOrderBy('c.id', 'DESC');

    if (fechaDesde) {
      qb.andWhere('c.fechaApertura >= :fechaDesde', { fechaDesde });
    }
    if (fechaHasta) {
      qb.andWhere('c.fechaApertura <= :fechaHasta', { fechaHasta });
    }

    return qb.getMany();
  }

  // =========================================================================
  // 0. RESUMEN COMERCIAL INTEGRAL PARA EL CENTRO DE REPORTES
  // =========================================================================
  async obtenerResumenComercial(filtros: ReporteFiltros = {}) {
    const [ventas, compras, cajas, productos, aniosRaw] = await Promise.all([
      this.consultarVentasFiltradas(filtros),
      this.consultarComprasFiltradas(filtros),
      this.consultarCajasFiltradas(filtros),
      this.productoRepo.find({
        where: { estado: true },
        relations: ['categoria', 'marca', 'proveedor'],
        order: { stock: 'ASC', nombre: 'ASC' },
      }),
      this.ventaRepo
        .createQueryBuilder('v')
        .select('DISTINCT EXTRACT(YEAR FROM v.fecha)', 'anio')
        .orderBy('anio', 'DESC')
        .getRawMany(),
    ]);

    const ventasValidas = ventas.filter((v) => v.estado !== 'Cancelada');
    const ventasConfirmadas = ventas.filter((v) => v.estado === 'Confirmada');
    const ventasPendientes = ventas.filter((v) => v.estado === 'Pendiente');
    const ventasCanceladas = ventas.filter((v) => v.estado === 'Cancelada');

    const ingresosNetos = ventasValidas.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const montoCancelado = ventasCanceladas.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const ticketPromedio = ventasValidas.length > 0 ? ingresosNetos / ventasValidas.length : 0;

    // Costos, utilidad, top prendas y ventas por categoría (solo sobre ventas válidas)
    let costoEstimado = 0;
    let unidadesVendidas = 0;

    const productosMap = new Map<
      number,
      {
        productoId: number;
        codigo: string;
        nombre: string;
        talla: string;
        categoria: string;
        unidades: number;
        ingresos: number;
        costo: number;
        utilidad: number;
      }
    >();

    const categoriasMap = new Map<string, { categoria: string; unidades: number; ingresos: number }>();
    const vendedoresMap = new Map<
      string,
      { nombre: string; canal: string; ordenes: number; ingresos: number; ticketPromedio: number }
    >();
    const canalesMap = new Map<string, { canal: string; etiqueta: string; ordenes: number; ingresos: number }>();
    const mediosPagoMap = new Map<string, { metodo: string; monto: number; transacciones: number }>();

    for (const v of ventasValidas) {
      const canalKey = v.canal === 'ONLINE_WEB' ? 'ONLINE_WEB' : 'POS_TIENDA';
      const canalLabel = canalKey === 'ONLINE_WEB' ? 'Tienda Virtual' : 'Punto de Venta (POS)';
      const canalAcc = canalesMap.get(canalKey) || {
        canal: canalKey,
        etiqueta: canalLabel,
        ordenes: 0,
        ingresos: 0,
      };
      canalAcc.ordenes += 1;
      canalAcc.ingresos += Number(v.total || 0);
      canalesMap.set(canalKey, canalAcc);

      const asesorNombre = v.usuario
        ? `${v.usuario.nombre} ${v.usuario.apellido}`.trim()
        : canalKey === 'ONLINE_WEB'
          ? 'Boutique Online (Autoservicio)'
          : 'Sin asesor asignado';
      const vendKey = `${asesorNombre}__${canalLabel}`;
      const vendAcc = vendedoresMap.get(vendKey) || {
        nombre: asesorNombre,
        canal: canalLabel,
        ordenes: 0,
        ingresos: 0,
        ticketPromedio: 0,
      };
      vendAcc.ordenes += 1;
      vendAcc.ingresos += Number(v.total || 0);
      vendAcc.ticketPromedio = vendAcc.ordenes > 0 ? vendAcc.ingresos / vendAcc.ordenes : 0;
      vendedoresMap.set(vendKey, vendAcc);

      if (v.pagos && v.pagos.length > 0) {
        for (const p of v.pagos) {
          const metodo = p.metodoPago?.nombre || 'Efectivo';
          const mpAcc = mediosPagoMap.get(metodo) || { metodo, monto: 0, transacciones: 0 };
          mpAcc.monto += Number(p.monto || 0);
          mpAcc.transacciones += 1;
          mediosPagoMap.set(metodo, mpAcc);
        }
      }

      if (v.detalles) {
        for (const d of v.detalles) {
          const cant = Number(d.cantidad || 0);
          const subtotal = Number(d.subtotal || cant * Number(d.precio || 0));
          const costoUnit = Number(d.producto?.precioCompra || 0);
          const costoLinea = costoUnit * cant;
          costoEstimado += costoLinea;
          unidadesVendidas += cant;

          const prodId = d.productoId || d.producto?.id || 0;
          const catNombre = d.producto?.categoria?.nombre || 'Sin categoría';

          if (prodId) {
            const pAcc = productosMap.get(prodId) || {
              productoId: prodId,
              codigo: d.producto?.codigo || `ID-${prodId}`,
              nombre: d.producto?.nombre || 'Prenda',
              talla: d.talla || d.producto?.talla || '-',
              categoria: catNombre,
              unidades: 0,
              ingresos: 0,
              costo: 0,
              utilidad: 0,
            };
            pAcc.unidades += cant;
            pAcc.ingresos += subtotal;
            pAcc.costo += costoLinea;
            pAcc.utilidad = pAcc.ingresos - pAcc.costo;
            productosMap.set(prodId, pAcc);
          }

          const cAcc = categoriasMap.get(catNombre) || {
            categoria: catNombre,
            unidades: 0,
            ingresos: 0,
          };
          cAcc.unidades += cant;
          cAcc.ingresos += subtotal;
          categoriasMap.set(catNombre, cAcc);
        }
      }
    }

    const utilidadEstimada = ingresosNetos - costoEstimado;
    const margenPorcentaje = ingresosNetos > 0 ? (utilidadEstimada / ingresosNetos) * 100 : 0;

    const comprasTotal = compras.reduce((acc, c) => acc + Number(c.total || 0), 0);

    // Inventario
    let valorInventarioCosto = 0;
    let valorInventarioVenta = 0;
    let stockTotalUnidades = 0;
    const alertasStockCritico: Array<{
      id: number;
      codigo: string;
      nombre: string;
      categoria: string;
      talla: string;
      stock: number;
      stockMinimo: number;
      precioVenta: number;
    }> = [];
    let sinStockCount = 0;

    for (const p of productos) {
      const stk = Number(p.stock || 0);
      const minStk = Number(p.stockMinimo ?? 3);
      stockTotalUnidades += stk;
      valorInventarioCosto += stk * Number(p.precioCompra || 0);
      valorInventarioVenta += stk * Number(p.precioVenta || 0);
      if (stk <= 0) sinStockCount += 1;
      if (stk <= minStk) {
        alertasStockCritico.push({
          id: p.id,
          codigo: p.codigo,
          nombre: p.nombre,
          categoria: p.categoria?.nombre || 'General',
          talla: p.talla || '-',
          stock: stk,
          stockMinimo: minStk,
          precioVenta: Number(p.precioVenta || 0),
        });
      }
    }

    const topProductos = Array.from(productosMap.values())
      .sort((a, b) => b.ingresos - a.ingresos || b.unidades - a.unidades)
      .slice(0, 10);

    const ventasPorCategoria = Array.from(categoriasMap.values()).sort(
      (a, b) => b.ingresos - a.ingresos,
    );

    const rendimientoVendedores = Array.from(vendedoresMap.values()).sort(
      (a, b) => b.ingresos - a.ingresos,
    );

    const ventasPorCanal = Array.from(canalesMap.values()).sort((a, b) => b.ingresos - a.ingresos);

    const mediosCobro = Array.from(mediosPagoMap.values()).sort((a, b) => b.monto - a.monto);

    const resumenCajas = cajas.slice(0, 15).map((c) => ({
      id: c.id,
      usuario: c.usuario ? `${c.usuario.nombre} ${c.usuario.apellido}` : 'Usuario',
      fechaApertura: c.fechaApertura,
      fechaCierre: c.fechaCierre,
      montoApertura: Number(c.montoApertura || 0),
      ventasEfectivo: Number(c.ventasEfectivo || 0),
      ventasTarjeta: Number(c.ventasTarjeta || 0),
      ventasQr: Number(c.ventasQr || 0),
      montoCierre: c.montoCierre !== null && c.montoCierre !== undefined ? Number(c.montoCierre) : null,
      diferencia: Number(c.diferencia || 0),
      estado: c.estado,
    }));

    const anioActual = new Date().getFullYear();
    const aniosSet = new Set<number>([anioActual, anioActual - 1]);
    for (const r of aniosRaw) {
      const a = parseInt(r.anio, 10);
      if (!Number.isNaN(a)) aniosSet.add(a);
    }
    const aniosDisponibles = Array.from(aniosSet).sort((a, b) => b - a);

    return {
      filtrosAplicados: this.describirFiltros(filtros),
      aniosDisponibles,
      kpis: {
        totalOrdenes: ventas.length,
        ventasValidas: ventasValidas.length,
        ventasConfirmadas: ventasConfirmadas.length,
        ventasPendientes: ventasPendientes.length,
        ventasCanceladas: ventasCanceladas.length,
        ingresosNetos: Number(ingresosNetos.toFixed(2)),
        montoCancelado: Number(montoCancelado.toFixed(2)),
        ticketPromedio: Number(ticketPromedio.toFixed(2)),
        unidadesVendidas,
        costoEstimado: Number(costoEstimado.toFixed(2)),
        utilidadEstimada: Number(utilidadEstimada.toFixed(2)),
        margenPorcentaje: Number(margenPorcentaje.toFixed(1)),
        comprasCantidad: compras.length,
        comprasTotal: Number(comprasTotal.toFixed(2)),
        totalPrendas: productos.length,
        stockTotalUnidades,
        valorInventarioCosto: Number(valorInventarioCosto.toFixed(2)),
        valorInventarioVenta: Number(valorInventarioVenta.toFixed(2)),
        stockCriticoCount: alertasStockCritico.length,
        sinStockCount,
      },
      topProductos,
      ventasPorCategoria,
      rendimientoVendedores,
      ventasPorCanal,
      mediosCobro,
      resumenCajas,
      alertasStockCritico: alertasStockCritico.slice(0, 20),
    };
  }

  // =========================================================================
  // 1. TICKET TÉRMICO (80mm) EN PDF
  // =========================================================================
  async generarTicketTermico(ventaId: number): Promise<Buffer> {
    const venta = await this.ventaRepo.findOne({
      where: { id: ventaId },
      relations: [
        'cliente',
        'usuario',
        'detalles',
        'detalles.producto',
        'detalles.producto.categoria',
        'pagos',
        'pagos.metodoPago',
        'delivery',
      ],
    });

    if (!venta) {
      throw new NotFoundException(`Venta #${ventaId} no encontrada`);
    }

    const itemsCount = venta.detalles ? venta.detalles.length : 1;
    const pageHeight = Math.max(500, 380 + itemsCount * 38);

    const doc = new (PDFDocument as any)({
      size: [226.77, pageHeight],
      margins: { top: 12, bottom: 12, left: 12, right: 12 },
    });

    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));

    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('SARTORIAL PRESTIGE', { align: 'center' })
      .fontSize(7)
      .font('Helvetica')
      .text('Boutique de Alta Confección & Estilo Formal', { align: 'center' })
      .text('Plaza 25 de Mayo #40 — Sucre, Bolivia', { align: 'center' })
      .text('NIT: 1029384021 — Tel: (+591) 4-6451234', { align: 'center' })
      .moveDown(0.5);

    doc
      .fontSize(8)
      .text('----------------------------------------------------', { align: 'center' })
      .moveDown(0.3);

    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .text(`RECIBO: ${venta.codigoComprobante}`, { align: 'left' })
      .font('Helvetica')
      .text(`Fecha: ${new Date(venta.fecha).toLocaleString('es-BO')}`)
      .text(`Canal: ${venta.canal === 'ONLINE_WEB' ? 'Boutique Online' : 'Punto de Venta (POS)'}`)
      .text(`Asesor: ${venta.usuario ? `${venta.usuario.nombre} ${venta.usuario.apellido}` : 'Venta Web'}`)
      .moveDown(0.3);

    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .text('DATOS DEL CLIENTE:')
      .font('Helvetica')
      .text(`Cliente: ${venta.cliente ? `${venta.cliente.nombre} ${venta.cliente.apellido}` : 'Consumidor Final'}`)
      .text(`CI/NIT: ${venta.cliente?.ciNit || '0'}`)
      .moveDown(0.4);

    doc
      .fontSize(7.5)
      .font('Helvetica-Bold')
      .text('CANT  DESCRIPCIÓN                    TOTAL (Bs.)')
      .text('----------------------------------------------------', { align: 'center' })
      .font('Helvetica');

    if (venta.detalles) {
      for (const d of venta.detalles) {
        const prodName = d.producto ? d.producto.nombre.slice(0, 24) : 'Prenda';
        const tallaStr = d.talla ? ` [${d.talla}]` : '';
        const subtotal = Number(d.subtotal || d.cantidad * d.precio).toFixed(2);
        doc
          .fontSize(7.5)
          .text(`${d.cantidad}x   ${prodName}${tallaStr}`)
          .text(`      P.U: Bs. ${Number(d.precio).toFixed(2)}            Bs. ${subtotal}`, { align: 'right' });
      }
    }

    if (venta.tipoEntrega === 'Delivery' && venta.delivery) {
      doc
        .fontSize(7.5)
        .text('1x   Portatraje & Despacho a Domicilio')
        .text(`      Envío especial            Bs. ${Number(venta.delivery.costoDelivery || 15).toFixed(2)}`, { align: 'right' });
    }

    doc
      .moveDown(0.3)
      .text('----------------------------------------------------', { align: 'center' })
      .fontSize(9)
      .font('Helvetica-Bold')
      .text(`TOTAL A PAGAR: Bs. ${Number(venta.total).toFixed(2)}`, { align: 'right' })
      .moveDown(0.4);

    if (venta.pagos && venta.pagos.length > 0) {
      doc.fontSize(7.5).font('Helvetica-Bold').text('PAGOS REALIZADOS:').font('Helvetica');
      for (const p of venta.pagos) {
        const metodo = p.metodoPago ? p.metodoPago.nombre : 'Pago';
        doc.text(`* ${metodo}: Bs. ${Number(p.monto).toFixed(2)}`);
      }
      doc.moveDown(0.4);
    }

    const qrData = `SARTORIAL-PRESTIGE|${venta.codigoComprobante}|TOTAL:${venta.total}|FECHA:${venta.fecha}|NIT:1029384021`;
    const qrBuffer = await QRCode.toBuffer(qrData, { width: 85, margin: 1 });
    doc.image(qrBuffer, (226.77 - 85) / 2, doc.y, { width: 85 });
    doc.moveDown(6.5);

    doc
      .fontSize(6.5)
      .font('Helvetica')
      .text('Prendas de alta sastrería y distinción.', { align: 'center' })
      .text('¡Gracias por vestir con Sartorial Prestige!', { align: 'center' })
      .end();

    return new Promise((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(buffers)));
    });
  }

  // =========================================================================
  // 2. FACTURA / RECIBO FORMAL A4 EN PDF
  // =========================================================================
  async generarFacturaA4(ventaId: number): Promise<Buffer> {
    const venta = await this.ventaRepo.findOne({
      where: { id: ventaId },
      relations: [
        'cliente',
        'usuario',
        'detalles',
        'detalles.producto',
        'detalles.producto.categoria',
        'detalles.producto.marca',
        'pagos',
        'pagos.metodoPago',
        'delivery',
      ],
    });

    if (!venta) {
      throw new NotFoundException(`Venta #${ventaId} no encontrada`);
    }

    const doc = new (PDFDocument as any)({
      size: 'A4',
      margins: { top: 36, bottom: 36, left: 36, right: 36 },
    });

    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));

    doc.rect(36, 36, 523, 6).fill('#131A26');

    doc
      .fontSize(20)
      .fillColor('#131A26')
      .font('Helvetica-Bold')
      .text('SARTORIAL PRESTIGE', 40, 55)
      .fontSize(9)
      .fillColor('#64748B')
      .font('Helvetica')
      .text('ALTA CONFECCIÓN & BOUTIQUE DE CABALLEROS', 40, 78)
      .text('Plaza 25 de Mayo #40 — Sucre, Chuquisaca, Bolivia', 40, 91)
      .text('Teléfono: (+591) 4-6451234 | info@sartorialprestige.com', 40, 104);

    doc
      .rect(380, 52, 175, 75)
      .strokeColor('#D4AF37')
      .lineWidth(1.5)
      .stroke();

    doc
      .fontSize(9)
      .fillColor('#131A26')
      .font('Helvetica-Bold')
      .text('NIT: 1029384021', 390, 62)
      .text('FACTURA PROFORMA', 390, 77)
      .fontSize(11)
      .fillColor('#D4AF37')
      .text(`N° ${venta.codigoComprobante}`, 390, 92)
      .fontSize(8)
      .fillColor('#64748B')
      .font('Helvetica')
      .text('Autorización: 394810293841', 390, 110);

    doc.moveTo(36, 140).lineTo(559, 140).strokeColor('#E2E8F0').lineWidth(1).stroke();

    doc.rect(36, 148, 523, 65).fillAndStroke('#F8FAFC', '#E2E8F0');

    doc
      .fontSize(9)
      .fillColor('#131A26')
      .font('Helvetica-Bold')
      .text('DATOS DE LA TRANSACCIÓN & CLIENTE', 46, 156)
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#334155')
      .text(`Señor(es): ${venta.cliente ? `${venta.cliente.nombre} ${venta.cliente.apellido}` : 'Consumidor Final'}`, 46, 172)
      .text(`Cédula / NIT: ${venta.cliente?.ciNit || '0'}`, 46, 187)
      .text(`Fecha de Emisión: ${new Date(venta.fecha).toLocaleString('es-BO')}`, 320, 172)
      .text(`Canal de Emisión: ${venta.canal === 'ONLINE_WEB' ? 'E-commerce Boutique Virtual' : 'Boutique Física (POS Mostrador)'}`, 320, 187);

    let tableY = 225;
    doc.rect(36, tableY, 523, 22).fill('#131A26');

    doc
      .fontSize(8.5)
      .font('Helvetica-Bold')
      .fillColor('#D4AF37')
      .text('CÓDIGO', 44, tableY + 6)
      .text('DESCRIPCIÓN DE LA PRENDA', 110, tableY + 6)
      .text('TALLA / CORTE', 310, tableY + 6)
      .text('CANT.', 410, tableY + 6)
      .text('P. UNIT.', 455, tableY + 6)
      .text('SUBTOTAL', 505, tableY + 6);

    tableY += 22;

    if (venta.detalles) {
      let isEven = false;
      for (const d of venta.detalles) {
        const prod = d.producto;
        const bg = isEven ? '#F8FAFC' : '#FFFFFF';
        doc.rect(36, tableY, 523, 24).fill(bg);

        doc
          .fontSize(8)
          .font('Helvetica')
          .fillColor('#1E293B')
          .text(prod ? prod.codigo : 'SKU', 44, tableY + 7)
          .text(prod ? prod.nombre : 'Prenda Formal', 110, tableY + 7)
          .text(`${d.talla || prod?.talla || '-'} / ${prod?.corte || 'Clásico'}`, 310, tableY + 7)
          .text(String(d.cantidad), 415, tableY + 7)
          .text(`Bs. ${Number(d.precio).toFixed(2)}`, 450, tableY + 7)
          .text(`Bs. ${Number(d.subtotal).toFixed(2)}`, 500, tableY + 7);

        tableY += 24;
        isEven = !isEven;
      }
    }

    if (venta.tipoEntrega === 'Delivery' && venta.delivery) {
      doc.rect(36, tableY, 523, 24).fill('#F8FAFC');
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#1E293B')
        .text('LOG-01', 44, tableY + 7)
        .text('Servicio de Despacho VIP (Planchado al Vapor y Portatrajes)', 110, tableY + 7)
        .text('Especial', 310, tableY + 7)
        .text('1', 415, tableY + 7)
        .text(`Bs. ${Number(venta.delivery.costoDelivery || 15).toFixed(2)}`, 450, tableY + 7)
        .text(`Bs. ${Number(venta.delivery.costoDelivery || 15).toFixed(2)}`, 500, tableY + 7);
      tableY += 24;
    }

    doc.moveTo(36, tableY).lineTo(559, tableY).strokeColor('#E2E8F0').stroke();
    tableY += 15;

    const qrData = `SARTORIAL|${venta.codigoComprobante}|${venta.total}|${venta.cliente?.ciNit || 0}|${venta.fecha}`;
    const qrBuffer = await QRCode.toBuffer(qrData, { width: 95, margin: 1 });
    doc.image(qrBuffer, 46, tableY, { width: 90 });

    doc
      .fontSize(8)
      .fillColor('#64748B')
      .font('Helvetica')
      .text('Código de Verificación Fiscal Digital', 46, tableY + 95)
      .text('Ley N° 453: La alteración de este documento constituye delito.', 46, tableY + 107);

    doc.rect(350, tableY, 209, 80).fillAndStroke('#F8FAFC', '#E2E8F0');

    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#64748B')
      .text('Subtotal Prendas:', 360, tableY + 12)
      .text(`Bs. ${Number(venta.total).toFixed(2)}`, 480, tableY + 12, { align: 'right', width: 70 })
      .text('Descuentos Aplicados:', 360, tableY + 28)
      .text('Bs. 0.00', 480, tableY + 28, { align: 'right', width: 70 })
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor('#131A26')
      .text('TOTAL FACTURADO:', 360, tableY + 52)
      .fillColor('#D4AF37')
      .text(`Bs. ${Number(venta.total).toFixed(2)}`, 470, tableY + 52, { align: 'right', width: 80 });

    doc
      .fontSize(8)
      .fillColor('#94A3B8')
      .font('Helvetica')
      .text('Sartorial Prestige — Confección fina, paños seleccionados y tradición de alta costura.', 36, 760, {
        align: 'center',
        width: 523,
      });

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(buffers)));
    });
  }

  // =========================================================================
  // 3. REPORTE EJECUTIVO GERENCIAL A4 EN PDF (FILTRABLE)
  // =========================================================================
  async generarReporteEjecutivoPdf(filtros: ReporteFiltros = {}): Promise<Buffer> {
    const resumen = await this.obtenerResumenComercial(filtros);
    const { kpis } = resumen;

    const doc = new (PDFDocument as any)({
      size: 'A4',
      margins: { top: 36, bottom: 40, left: 36, right: 36 },
    });

    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));

    const fmtBs = (n: number) =>
      `Bs. ${Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > 775) {
        doc.addPage();
        doc.rect(36, 28, 523, 4).fill('#131A26');
        doc.y = 44;
      }
    };

    // Cabecera institucional
    doc.rect(36, 32, 523, 6).fill('#131A26');
    doc
      .fontSize(18)
      .fillColor('#131A26')
      .font('Helvetica-Bold')
      .text('SARTORIAL PRESTIGE', 36, 48)
      .fontSize(10)
      .fillColor('#B59024')
      .text('REPORTE EJECUTIVO COMERCIAL Y DE INVENTARIO', 36, 70)
      .fontSize(8)
      .fillColor('#64748B')
      .font('Helvetica')
      .text(`Generado el: ${new Date().toLocaleString('es-BO')}`, 360, 50, { width: 199, align: 'right' })
      .text('Sucre, Bolivia — Sistema de Gestión', 360, 64, { width: 199, align: 'right' });

    // Barra de filtros aplicados
    doc.rect(36, 88, 523, 22).fillAndStroke('#F8FAFC', '#E2E8F0');
    doc
      .fontSize(8)
      .fillColor('#334155')
      .font('Helvetica-Bold')
      .text(resumen.filtrosAplicados, 44, 95, { width: 507 });

    // Tarjetas KPI (2 filas x 3 columnas)
    const cards = [
      {
        titulo: 'INGRESOS NETOS (SIN ANULADAS)',
        valor: fmtBs(kpis.ingresosNetos),
        sub: `${kpis.ventasValidas} órdenes válidas | ${kpis.ventasCanceladas} anuladas`,
        color: '#131A26',
      },
      {
        titulo: 'TICKET PROMEDIO',
        valor: fmtBs(kpis.ticketPromedio),
        sub: `${kpis.unidadesVendidas} prendas vendidas`,
        color: '#0F766E',
      },
      {
        titulo: 'UTILIDAD BRUTA ESTIMADA',
        valor: fmtBs(kpis.utilidadEstimada),
        sub: `Margen estimado: ${kpis.margenPorcentaje.toFixed(1)}%`,
        color: '#15803D',
      },
      {
        titulo: 'INVERSIÓN EN COMPRAS',
        valor: fmtBs(kpis.comprasTotal),
        sub: `${kpis.comprasCantidad} ingresos de lote`,
        color: '#1D4ED8',
      },
      {
        titulo: 'VALORIZACIÓN INVENTARIO',
        valor: fmtBs(kpis.valorInventarioVenta),
        sub: `${kpis.totalPrendas} modelos | ${kpis.stockTotalUnidades} unidades`,
        color: '#B59024',
      },
      {
        titulo: 'ALERTAS DE STOCK CRÍTICO',
        valor: `${kpis.stockCriticoCount} prendas`,
        sub: `${kpis.sinStockCount} agotadas (stock = 0)`,
        color: '#DC2626',
      },
    ];

    const startY = 122;
    const cardW = 167;
    const cardH = 54;
    const gapX = 11;
    const gapY = 10;

    cards.forEach((c, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 36 + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      doc.rect(x, y, cardW, cardH).fillAndStroke('#FFFFFF', '#CBD5E1');
      doc.rect(x, y, 4, cardH).fill(c.color);
      doc
        .fontSize(6.5)
        .fillColor('#64748B')
        .font('Helvetica-Bold')
        .text(c.titulo, x + 10, y + 7, { width: cardW - 14 });
      doc
        .fontSize(12)
        .fillColor(c.color)
        .font('Helvetica-Bold')
        .text(c.valor, x + 10, y + 20, { width: cardW - 14 });
      doc
        .fontSize(7)
        .fillColor('#475569')
        .font('Helvetica')
        .text(c.sub, x + 10, y + 38, { width: cardW - 14 });
    });

    doc.y = startY + 2 * (cardH + gapY) + 8;

    const drawSectionTitle = (titulo: string) => {
      ensureSpace(45);
      const y = doc.y;
      doc.rect(36, y, 523, 20).fill('#131A26');
      doc
        .fontSize(9)
        .fillColor('#D4AF37')
        .font('Helvetica-Bold')
        .text(titulo, 44, y + 6);
      doc.y = y + 24;
    };

    // Sección 1: Top Prendas Más Vendidas
    drawSectionTitle('1. TOP PRENDAS MÁS VENDIDAS');
    if (resumen.topProductos.length === 0) {
      doc.fontSize(8.5).fillColor('#64748B').font('Helvetica').text('Sin ventas registradas para los filtros seleccionados.', 42, doc.y);
      doc.moveDown(1.2);
    } else {
      const headerY = doc.y;
      doc.rect(36, headerY, 523, 18).fill('#F1F5F9');
      doc
        .fontSize(7.5)
        .fillColor('#334155')
        .font('Helvetica-Bold')
        .text('SKU', 42, headerY + 5)
        .text('PRENDA', 110, headerY + 5)
        .text('CATEGORÍA', 275, headerY + 5)
        .text('UNID.', 365, headerY + 5, { width: 35, align: 'right' })
        .text('INGRESOS', 405, headerY + 5, { width: 70, align: 'right' })
        .text('UTILIDAD', 480, headerY + 5, { width: 73, align: 'right' });
      doc.y = headerY + 18;

      resumen.topProductos.forEach((p, i) => {
        ensureSpace(22);
        const y = doc.y;
        if (i % 2 === 1) doc.rect(36, y, 523, 18).fill('#F8FAFC');
        doc
          .fontSize(7.5)
          .fillColor('#1E293B')
          .font('Helvetica')
          .text(p.codigo.slice(0, 14), 42, y + 5)
          .text(p.nombre.slice(0, 32), 110, y + 5)
          .text(p.categoria.slice(0, 18), 275, y + 5)
          .text(String(p.unidades), 365, y + 5, { width: 35, align: 'right' })
          .text(fmtBs(p.ingresos), 405, y + 5, { width: 70, align: 'right' })
          .text(fmtBs(p.utilidad), 480, y + 5, { width: 73, align: 'right' });
        doc.y = y + 18;
      });
      doc.moveDown(0.8);
    }

    // Sección 2: Rendimiento por Asesor y Canal
    drawSectionTitle('2. RENDIMIENTO POR ASESOR / CANAL');
    if (resumen.rendimientoVendedores.length === 0) {
      doc.fontSize(8.5).fillColor('#64748B').font('Helvetica').text('Sin datos de asesores en el período.', 42, doc.y);
      doc.moveDown(1.2);
    } else {
      const headerY = doc.y;
      doc.rect(36, headerY, 523, 18).fill('#F1F5F9');
      doc
        .fontSize(7.5)
        .fillColor('#334155')
        .font('Helvetica-Bold')
        .text('ASESOR / VENDEDOR', 42, headerY + 5)
        .text('CANAL', 225, headerY + 5)
        .text('ÓRDENES', 345, headerY + 5, { width: 50, align: 'right' })
        .text('TICKET PROM.', 400, headerY + 5, { width: 75, align: 'right' })
        .text('FACTURACIÓN', 480, headerY + 5, { width: 73, align: 'right' });
      doc.y = headerY + 18;

      resumen.rendimientoVendedores.forEach((v, i) => {
        ensureSpace(22);
        const y = doc.y;
        if (i % 2 === 1) doc.rect(36, y, 523, 18).fill('#F8FAFC');
        doc
          .fontSize(7.5)
          .fillColor('#1E293B')
          .font('Helvetica')
          .text(v.nombre.slice(0, 32), 42, y + 5)
          .text(v.canal, 225, y + 5)
          .text(String(v.ordenes), 345, y + 5, { width: 50, align: 'right' })
          .text(fmtBs(v.ticketPromedio), 400, y + 5, { width: 75, align: 'right' })
          .text(fmtBs(v.ingresos), 480, y + 5, { width: 73, align: 'right' });
        doc.y = y + 18;
      });
      doc.moveDown(0.8);
    }

    // Sección 3: Medios de Cobro
    drawSectionTitle('3. RESUMEN DE MEDIOS DE COBRO');
    if (resumen.mediosCobro.length === 0) {
      doc.fontSize(8.5).fillColor('#64748B').font('Helvetica').text('Sin pagos registrados en el período.', 42, doc.y);
      doc.moveDown(1.2);
    } else {
      const headerY = doc.y;
      doc.rect(36, headerY, 523, 18).fill('#F1F5F9');
      doc
        .fontSize(7.5)
        .fillColor('#334155')
        .font('Helvetica-Bold')
        .text('MÉTODO DE PAGO', 42, headerY + 5)
        .text('TRANSACCIONES', 310, headerY + 5, { width: 90, align: 'right' })
        .text('MONTO COBRADO', 420, headerY + 5, { width: 133, align: 'right' });
      doc.y = headerY + 18;

      resumen.mediosCobro.forEach((m, i) => {
        ensureSpace(22);
        const y = doc.y;
        if (i % 2 === 1) doc.rect(36, y, 523, 18).fill('#F8FAFC');
        doc
          .fontSize(7.5)
          .fillColor('#1E293B')
          .font('Helvetica')
          .text(m.metodo, 42, y + 5)
          .text(String(m.transacciones), 310, y + 5, { width: 90, align: 'right' })
          .text(fmtBs(m.monto), 420, y + 5, { width: 133, align: 'right' });
        doc.y = y + 18;
      });
      doc.moveDown(0.8);
    }

    // Sección 4: Alertas de Stock Crítico
    drawSectionTitle('4. ALERTAS DE STOCK CRÍTICO (PRIORIDAD DE REPOSICIÓN)');
    const stockRows = resumen.alertasStockCritico.slice(0, 12);
    if (stockRows.length === 0) {
      doc.fontSize(8.5).fillColor('#15803D').font('Helvetica').text('Todo el inventario se encuentra por encima del stock mínimo.', 42, doc.y);
    } else {
      const headerY = doc.y;
      doc.rect(36, headerY, 523, 18).fill('#FEF2F2');
      doc
        .fontSize(7.5)
        .fillColor('#991B1B')
        .font('Helvetica-Bold')
        .text('SKU', 42, headerY + 5)
        .text('PRENDA', 110, headerY + 5)
        .text('TALLA', 320, headerY + 5)
        .text('STOCK', 385, headerY + 5, { width: 45, align: 'right' })
        .text('MÍNIMO', 435, headerY + 5, { width: 45, align: 'right' })
        .text('P. VENTA', 485, headerY + 5, { width: 68, align: 'right' });
      doc.y = headerY + 18;

      stockRows.forEach((p, i) => {
        ensureSpace(20);
        const y = doc.y;
        if (i % 2 === 1) doc.rect(36, y, 523, 18).fill('#FFF5F5');
        doc
          .fontSize(7.5)
          .fillColor('#1E293B')
          .font('Helvetica')
          .text(p.codigo.slice(0, 14), 42, y + 5)
          .text(p.nombre.slice(0, 38), 110, y + 5)
          .text(p.talla, 320, y + 5)
          .fillColor(p.stock <= 0 ? '#DC2626' : '#B45309')
          .font('Helvetica-Bold')
          .text(String(p.stock), 385, y + 5, { width: 45, align: 'right' })
          .fillColor('#475569')
          .font('Helvetica')
          .text(String(p.stockMinimo), 435, y + 5, { width: 45, align: 'right' })
          .text(fmtBs(p.precioVenta), 485, y + 5, { width: 68, align: 'right' });
        doc.y = y + 18;
      });
    }

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(buffers)));
    });
  }

  // =========================================================================
  // 4. EXPORTACIÓN DE VENTAS A EXCEL (CON FILTROS Y EXCLUSIÓN DE CANCELADAS)
  // =========================================================================
  async exportarVentasExcel(filtros: ReporteFiltros = {}): Promise<Buffer> {
    const ventas = await this.consultarVentasFiltradas(filtros);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sartorial Prestige System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Ventas Boutique');

    sheet.mergeCells('A1:I1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'SARTORIAL PRESTIGE — REPORTE GENERAL DE VENTAS';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF131A26' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 30;

    sheet.mergeCells('A2:I2');
    const subCell = sheet.getCell('A2');
    subCell.value = `${this.describirFiltros(filtros)}  |  Generado: ${new Date().toLocaleString('es-BO')}`;
    subCell.font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 20;

    sheet.getRow(4).values = [
      'N° Comprobante',
      'Fecha',
      'Cliente',
      'CI / NIT',
      'Canal de Venta',
      'Medios de Pago',
      'Asesor / Vendedor',
      'Estado',
      'Total (Bs.)',
    ];
    sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD4AF37' } };
    sheet.getRow(4).height = 22;

    sheet.columns = [
      { key: 'codigo', width: 18 },
      { key: 'fecha', width: 22 },
      { key: 'cliente', width: 28 },
      { key: 'ciNit', width: 16 },
      { key: 'canal', width: 22 },
      { key: 'pagos', width: 24 },
      { key: 'asesor', width: 24 },
      { key: 'estado', width: 14 },
      { key: 'total', width: 18 },
    ];

    let totalValido = 0;
    let totalCancelado = 0;
    let countValidas = 0;
    let countCanceladas = 0;

    ventas.forEach((v) => {
      const metodos =
        v.pagos && v.pagos.length > 0
          ? v.pagos.map((p) => p.metodoPago?.nombre || 'Pago').join(', ')
          : '-';
      const monto = Number(v.total || 0);
      const row = sheet.addRow({
        codigo: v.codigoComprobante || `TKT-${v.id}`,
        fecha: new Date(v.fecha).toLocaleString('es-BO'),
        cliente: v.cliente ? `${v.cliente.nombre} ${v.cliente.apellido}` : 'Consumidor Final',
        ciNit: v.cliente?.ciNit || '0',
        canal: v.canal === 'ONLINE_WEB' ? 'Tienda Virtual' : 'Punto de Venta (POS)',
        pagos: metodos,
        asesor: v.usuario ? `${v.usuario.nombre} ${v.usuario.apellido}` : 'Online',
        estado: v.estado,
        total: monto,
      });
      row.getCell(9).numFmt = '#,##0.00';

      if (v.estado === 'Cancelada') {
        totalCancelado += monto;
        countCanceladas += 1;
        row.font = { color: { argb: 'FFDC2626' }, strike: true };
      } else {
        totalValido += monto;
        countValidas += 1;
      }
    });

    sheet.addRow([]);

    const totalRow = sheet.addRow({
      codigo: `TOTAL NETO (${countValidas} válidas)`,
      fecha: '',
      cliente: '',
      ciNit: '',
      canal: '',
      pagos: '',
      asesor: '',
      estado: 'VÁLIDAS',
      total: totalValido,
    });
    totalRow.font = { bold: true, color: { argb: 'FF131A26' } };
    totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    totalRow.getCell(9).numFmt = '#,##0.00';

    if (countCanceladas > 0) {
      const cancelRow = sheet.addRow({
        codigo: `ANULADAS (${countCanceladas} excluidas)`,
        fecha: '',
        cliente: '',
        ciNit: '',
        canal: '',
        pagos: '',
        asesor: '',
        estado: 'Cancelada',
        total: totalCancelado,
      });
      cancelRow.font = { italic: true, color: { argb: 'FFDC2626' } };
      cancelRow.getCell(9).numFmt = '#,##0.00';
    }

    const excelBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(excelBuffer);
  }

  // =========================================================================
  // 5. EXPORTACIÓN DE CATÁLOGO / INVENTARIO A EXCEL
  // =========================================================================
  async exportarInventarioExcel(soloStockBajo = false): Promise<Buffer> {
    let productos = await this.productoRepo.find({
      where: { estado: true },
      relations: ['categoria', 'marca', 'proveedor'],
      order: { stock: 'ASC', id: 'DESC' },
    });

    if (soloStockBajo) {
      productos = productos.filter((p) => Number(p.stock) <= Number(p.stockMinimo ?? 3));
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sartorial Prestige System';
    const sheet = workbook.addWorksheet(soloStockBajo ? 'Stock Crítico' : 'Inventario & Catálogo');

    sheet.mergeCells('A1:N1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = soloStockBajo
      ? 'SARTORIAL PRESTIGE — REPORTE DE STOCK CRÍTICO Y REPOSICIÓN'
      : 'SARTORIAL PRESTIGE — KARDEX DE INVENTARIO Y VALORIZACIÓN';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF131A26' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 30;

    sheet.mergeCells('A2:N2');
    const subCell = sheet.getCell('A2');
    subCell.value = `Generado el: ${new Date().toLocaleString('es-BO')}  |  Total modelos listados: ${productos.length}`;
    subCell.font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 20;

    sheet.getRow(4).values = [
      'SKU / Código',
      'Prenda / Modelo',
      'Categoría',
      'Firma / Marca',
      'Proveedor Textil',
      'Talla',
      'Corte',
      'Paño / Tejido',
      'Stock Actual',
      'Stock Mínimo',
      'Estado Stock',
      'P. Compra (Bs.)',
      'P. Venta (Bs.)',
      'Valorización Venta (Bs.)',
    ];
    sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF10B981' } };
    sheet.getRow(4).height = 22;

    sheet.columns = [
      { key: 'codigo', width: 16 },
      { key: 'nombre', width: 32 },
      { key: 'categoria', width: 20 },
      { key: 'marca', width: 18 },
      { key: 'proveedor', width: 24 },
      { key: 'talla', width: 10 },
      { key: 'corte', width: 14 },
      { key: 'material', width: 22 },
      { key: 'stock', width: 13 },
      { key: 'stockMinimo', width: 13 },
      { key: 'estadoStock', width: 14 },
      { key: 'precioCompra', width: 16 },
      { key: 'precioVenta', width: 16 },
      { key: 'valorizacion', width: 22 },
    ];

    let totalUnidades = 0;
    let totalValorVenta = 0;

    productos.forEach((p) => {
      const stk = Number(p.stock || 0);
      const minStk = Number(p.stockMinimo ?? 3);
      const pCompra = Number(p.precioCompra || 0);
      const pVenta = Number(p.precioVenta || 0);
      const valorizacion = stk * pVenta;
      const estadoStock = stk <= 0 ? 'Agotado' : stk <= minStk ? 'Stock Bajo' : 'Óptimo';

      totalUnidades += stk;
      totalValorVenta += valorizacion;

      const row = sheet.addRow({
        codigo: p.codigo,
        nombre: p.nombre,
        categoria: p.categoria?.nombre || 'General',
        marca: p.marca?.nombre || 'Sartorial',
        proveedor: p.proveedor?.nombre || '-',
        talla: p.talla,
        corte: p.corte || 'Clásico',
        material: p.material || '-',
        stock: stk,
        stockMinimo: minStk,
        estadoStock,
        precioCompra: pCompra,
        precioVenta: pVenta,
        valorizacion,
      });
      row.getCell(12).numFmt = '#,##0.00';
      row.getCell(13).numFmt = '#,##0.00';
      row.getCell(14).numFmt = '#,##0.00';

      if (stk <= 0) {
        row.getCell(11).font = { bold: true, color: { argb: 'FFDC2626' } };
      } else if (stk <= minStk) {
        row.getCell(11).font = { bold: true, color: { argb: 'FFD97706' } };
      }
    });

    sheet.addRow([]);
    const totRow = sheet.addRow({
      codigo: 'TOTAL INVENTARIO',
      nombre: '',
      categoria: '',
      marca: '',
      proveedor: '',
      talla: '',
      corte: '',
      material: '',
      stock: totalUnidades,
      stockMinimo: '',
      estadoStock: '',
      precioCompra: '',
      precioVenta: '',
      valorizacion: totalValorVenta,
    });
    totRow.font = { bold: true };
    totRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    totRow.getCell(14).numFmt = '#,##0.00';

    const excelBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(excelBuffer);
  }

  // =========================================================================
  // 6. EXPORTACIÓN DE COMPRAS / LOTES A EXCEL
  // =========================================================================
  async exportarComprasExcel(filtros: ReporteFiltros = {}): Promise<Buffer> {
    const compras = await this.consultarComprasFiltradas(filtros);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sartorial Prestige System';
    const sheet = workbook.addWorksheet('Compras e Ingresos');

    sheet.mergeCells('A1:G1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'SARTORIAL PRESTIGE — REPORTE DE COMPRAS E INGRESO DE LOTES';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF131A26' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 30;

    sheet.mergeCells('A2:G2');
    const subCell = sheet.getCell('A2');
    subCell.value = `${this.describirFiltros(filtros)}  |  Generado: ${new Date().toLocaleString('es-BO')}`;
    subCell.font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 20;

    sheet.getRow(4).values = [
      'ID Lote',
      'Fecha',
      'Proveedor',
      'Registrado por',
      'Ítems',
      'Observaciones',
      'Total Compra (Bs.)',
    ];
    sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } };
    sheet.getRow(4).height = 22;

    sheet.columns = [
      { key: 'id', width: 12 },
      { key: 'fecha', width: 22 },
      { key: 'proveedor', width: 28 },
      { key: 'usuario', width: 24 },
      { key: 'items', width: 12 },
      { key: 'observaciones', width: 36 },
      { key: 'total', width: 20 },
    ];

    let totalCompras = 0;
    compras.forEach((c) => {
      const monto = Number(c.total || 0);
      totalCompras += monto;
      const row = sheet.addRow({
        id: `LOT-${String(c.id).padStart(4, '0')}`,
        fecha: new Date(c.fecha).toLocaleString('es-BO'),
        proveedor: c.proveedor?.nombre || '-',
        usuario: c.usuario ? `${c.usuario.nombre} ${c.usuario.apellido}` : '-',
        items: c.detalles ? c.detalles.reduce((acc, d) => acc + Number(d.cantidad || 0), 0) : 0,
        observaciones: c.observaciones || '-',
        total: monto,
      });
      row.getCell(7).numFmt = '#,##0.00';
    });

    sheet.addRow([]);
    const totRow = sheet.addRow({
      id: `TOTAL (${compras.length} lotes)`,
      fecha: '',
      proveedor: '',
      usuario: '',
      items: '',
      observaciones: '',
      total: totalCompras,
    });
    totRow.font = { bold: true };
    totRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    totRow.getCell(7).numFmt = '#,##0.00';

    const excelBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(excelBuffer);
  }

  // =========================================================================
  // 7. EXPORTACIÓN DE CIERRES DE CAJA A EXCEL
  // =========================================================================
  async exportarCajasExcel(filtros: ReporteFiltros = {}): Promise<Buffer> {
    const cajas = await this.consultarCajasFiltradas(filtros);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sartorial Prestige System';
    const sheet = workbook.addWorksheet('Cierres de Caja');

    sheet.mergeCells('A1:K1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'SARTORIAL PRESTIGE — REPORTE DE APERTURAS Y CIERRES DE CAJA';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF131A26' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 30;

    sheet.mergeCells('A2:K2');
    const subCell = sheet.getCell('A2');
    subCell.value = `${this.describirFiltros(filtros)}  |  Generado: ${new Date().toLocaleString('es-BO')}`;
    subCell.font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 20;

    sheet.getRow(4).values = [
      'Sesión',
      'Cajero / Responsable',
      'Apertura',
      'Cierre',
      'Estado',
      'Monto Apertura',
      'Ventas Efectivo',
      'Ventas Tarjeta',
      'Ventas QR',
      'Monto Cierre',
      'Diferencia (Bs.)',
    ];
    sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B5CF6' } };
    sheet.getRow(4).height = 22;

    sheet.columns = [
      { key: 'id', width: 12 },
      { key: 'usuario', width: 24 },
      { key: 'apertura', width: 20 },
      { key: 'cierre', width: 20 },
      { key: 'estado', width: 12 },
      { key: 'montoApertura', width: 16 },
      { key: 'efectivo', width: 16 },
      { key: 'tarjeta', width: 16 },
      { key: 'qr', width: 16 },
      { key: 'montoCierre', width: 16 },
      { key: 'diferencia', width: 16 },
    ];

    let sumEf = 0;
    let sumTj = 0;
    let sumQr = 0;
    let sumDif = 0;

    cajas.forEach((c) => {
      const ef = Number(c.ventasEfectivo || 0);
      const tj = Number(c.ventasTarjeta || 0);
      const qr = Number(c.ventasQr || 0);
      const dif = Number(c.diferencia || 0);
      sumEf += ef;
      sumTj += tj;
      sumQr += qr;
      sumDif += dif;

      const row = sheet.addRow({
        id: `CAJ-${String(c.id).padStart(4, '0')}`,
        usuario: c.usuario ? `${c.usuario.nombre} ${c.usuario.apellido}` : '-',
        apertura: new Date(c.fechaApertura).toLocaleString('es-BO'),
        cierre: c.fechaCierre ? new Date(c.fechaCierre).toLocaleString('es-BO') : 'En curso',
        estado: c.estado,
        montoApertura: Number(c.montoApertura || 0),
        efectivo: ef,
        tarjeta: tj,
        qr,
        montoCierre: c.montoCierre !== null && c.montoCierre !== undefined ? Number(c.montoCierre) : null,
        diferencia: dif,
      });

      [6, 7, 8, 9, 10, 11].forEach((colIdx) => {
        row.getCell(colIdx).numFmt = '#,##0.00';
      });
    });

    sheet.addRow([]);
    const totRow = sheet.addRow({
      id: `TOTALES (${cajas.length})`,
      usuario: '',
      apertura: '',
      cierre: '',
      estado: '',
      montoApertura: '',
      efectivo: sumEf,
      tarjeta: sumTj,
      qr: sumQr,
      montoCierre: '',
      diferencia: sumDif,
    });
    totRow.font = { bold: true };
    totRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    [7, 8, 9, 11].forEach((colIdx) => {
      totRow.getCell(colIdx).numFmt = '#,##0.00';
    });

    const excelBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(excelBuffer);
  }

  // =========================================================================
  // 8. ESTADÍSTICAS MENSUALES REALES PARA GRÁFICOS
  // =========================================================================
  async obtenerEstadisticasMensuales(year: number = new Date().getFullYear()) {
    const rawData = await this.ventaRepo
      .createQueryBuilder('v')
      .select('EXTRACT(MONTH FROM v.fecha)', 'mes')
      .addSelect('SUM(v.total)', 'total')
      .addSelect('COUNT(v.id)', 'cantidad')
      .where('EXTRACT(YEAR FROM v.fecha) = :year', { year })
      .andWhere("v.estado != 'Cancelada'")
      .groupBy('EXTRACT(MONTH FROM v.fecha)')
      .orderBy('mes', 'ASC')
      .getRawMany();

    const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const resultado = mesesNombres.map((nombre, idx) => {
      const mesNum = idx + 1;
      const found = rawData.find((r) => parseInt(r.mes, 10) === mesNum);
      return {
        mes: mesNum,
        nombre,
        total: found ? parseFloat(found.total) : 0,
        cantidad: found ? parseInt(found.cantidad, 10) : 0,
      };
    });

    return {
      year,
      labels: mesesNombres,
      totales: resultado.map((r) => r.total),
      cantidades: resultado.map((r) => r.cantidad),
      resumen: resultado,
    };
  }
}
