import {
  Controller,
  Get,
  Param,
  Res,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { DocumentosService, ReporteFiltros } from './documentos.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Documentos & Reportes (PDF / Excel)')
@Controller('documentos')
export class DocumentosController {
  constructor(private readonly documentosService: DocumentosService) {}

  private extraerFiltros(
    desde?: string,
    hasta?: string,
    canal?: string,
    estado?: string,
    usuarioId?: string,
  ): ReporteFiltros {
    const parsedUsuarioId = usuarioId ? parseInt(usuarioId, 10) : undefined;
    return {
      desde,
      hasta,
      canal,
      estado,
      usuarioId: parsedUsuarioId && !Number.isNaN(parsedUsuarioId) ? parsedUsuarioId : undefined,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('resumen')
  @ApiOperation({ summary: 'Obtener resumen comercial integral con filtros (KPIs, top prendas, asesores, cajas, stock crítico)' })
  @ApiQuery({ name: 'desde', required: false, description: 'Fecha inicial (YYYY-MM-DD)' })
  @ApiQuery({ name: 'hasta', required: false, description: 'Fecha final (YYYY-MM-DD)' })
  @ApiQuery({ name: 'canal', required: false, description: 'TODOS | POS_TIENDA | ONLINE_WEB' })
  @ApiQuery({ name: 'estado', required: false, description: 'VALIDAS | TODAS | Confirmada | Pendiente | Cancelada' })
  @ApiQuery({ name: 'usuarioId', required: false })
  obtenerResumenComercial(
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('canal') canal?: string,
    @Query('estado') estado?: string,
    @Query('usuarioId') usuarioId?: string,
  ) {
    return this.documentosService.obtenerResumenComercial(
      this.extraerFiltros(desde, hasta, canal, estado, usuarioId),
    );
  }

  @Get('ticket/:ventaId')
  @ApiOperation({ summary: 'Generar ticket térmico (80mm) en PDF con Código QR' })
  async descargarTicket(
    @Param('ventaId', ParseIntPipe) ventaId: number,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.documentosService.generarTicketTermico(ventaId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="Ticket_Sartorial_${ventaId}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  @Get('factura/:ventaId')
  @ApiOperation({ summary: 'Generar factura / recibo formal A4 en PDF' })
  async descargarFactura(
    @Param('ventaId', ParseIntPipe) ventaId: number,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.documentosService.generarFacturaA4(ventaId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="Factura_Sartorial_${ventaId}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('reporte-ejecutivo/pdf')
  @ApiOperation({ summary: 'Generar reporte ejecutivo comercial y de inventario en PDF A4' })
  async descargarReporteEjecutivoPdf(
    @Res() res: Response,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('canal') canal?: string,
    @Query('estado') estado?: string,
    @Query('usuarioId') usuarioId?: string,
  ) {
    const pdfBuffer = await this.documentosService.generarReporteEjecutivoPdf(
      this.extraerFiltros(desde, hasta, canal, estado, usuarioId),
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="Reporte_Ejecutivo_Sartorial_Prestige.pdf"',
    );
    res.send(pdfBuffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('ventas/excel')
  @ApiOperation({ summary: 'Exportar histórico de ventas a Excel (.xlsx) con filtros' })
  async exportarVentasExcel(
    @Res() res: Response,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('canal') canal?: string,
    @Query('estado') estado?: string,
    @Query('usuarioId') usuarioId?: string,
  ) {
    const buffer = await this.documentosService.exportarVentasExcel(
      this.extraerFiltros(desde, hasta, canal, estado, usuarioId),
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Ventas_Sartorial_Prestige.xlsx"',
    );
    res.send(buffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('inventario/excel')
  @ApiOperation({ summary: 'Exportar catálogo e inventario actual a Excel (.xlsx)' })
  async exportarInventarioExcel(
    @Res() res: Response,
    @Query('soloStockBajo') soloStockBajo?: string,
  ) {
    const soloCritico = soloStockBajo === 'true';
    const buffer = await this.documentosService.exportarInventarioExcel(soloCritico);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${soloCritico ? 'Stock_Critico_Sartorial_Prestige.xlsx' : 'Inventario_Sartorial_Prestige.xlsx'}"`,
    );
    res.send(buffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('compras/excel')
  @ApiOperation({ summary: 'Exportar compras e ingreso de lotes a Excel (.xlsx)' })
  async exportarComprasExcel(
    @Res() res: Response,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    const buffer = await this.documentosService.exportarComprasExcel({ desde, hasta });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Compras_Sartorial_Prestige.xlsx"',
    );
    res.send(buffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('cajas/excel')
  @ApiOperation({ summary: 'Exportar historial de aperturas y cierres de caja a Excel (.xlsx)' })
  async exportarCajasExcel(
    @Res() res: Response,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    const buffer = await this.documentosService.exportarCajasExcel({ desde, hasta });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Cajas_Sartorial_Prestige.xlsx"',
    );
    res.send(buffer);
  }

  @Get('estadisticas-mensuales')
  @ApiOperation({ summary: 'Obtener totales de ventas por mes calculados desde la base de datos' })
  obtenerEstadisticasMensuales(@Query('year') year?: string) {
    return this.documentosService.obtenerEstadisticasMensuales(year ? +year : undefined);
  }
}
