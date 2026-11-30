import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { EstadoVenta, TipoEntrega } from '../entities/venta.entity';

export class DetalleVentaItemDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El identificador de la prenda debe ser numérico' })
  productoId: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber({}, { message: 'La cantidad debe ser un número válido' })
  cantidad: number;

  @ApiProperty({ example: 2450.0 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio debe ser un número válido' })
  precio: number;

  @ApiProperty({ example: '40R', required: false })
  @IsString({ message: 'La talla debe ser un texto válido' })
  @IsOptional()
  talla?: string;

  @ApiProperty({ example: 'Azul Marino', required: false })
  @IsString({ message: 'El color debe ser un texto válido' })
  @IsOptional()
  color?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  componentes?: { productoId: number; cantidad: number }[];
}

export class PagoItemDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El método de pago debe ser numérico' })
  metodoPagoId: number;

  @ApiProperty({ example: 2450.0 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El monto del pago debe ser un número válido' })
  monto: number;

  @ApiProperty({ example: 'TRX-948192', required: false })
  @IsString({ message: 'La referencia debe ser un texto válido' })
  @IsOptional()
  referencia?: string;
}

export class CreateVentaDto {
  @ApiProperty({ example: 1, required: false })
  @Type(() => Number)
  @IsNumber({}, { message: 'El identificador de cliente debe ser numérico' })
  @IsOptional()
  clienteId?: number;

  @ApiProperty({ example: 'ONLINE_WEB', required: false })
  @IsString({ message: 'El canal de venta debe ser un texto válido' })
  @IsOptional()
  canal?: string;

  @ApiProperty({ enum: ['Confirmada', 'Cancelada', 'Pendiente'], required: false })
  @IsEnum(['Confirmada', 'Cancelada', 'Pendiente'], {
    message: 'El estado de la venta debe ser Confirmada, Cancelada o Pendiente',
  })
  @IsOptional()
  estado?: EstadoVenta;

  @ApiProperty({ enum: ['Tienda', 'Delivery'], required: false })
  @IsEnum(['Tienda', 'Delivery'], {
    message: 'El tipo de entrega debe ser Tienda o Delivery',
  })
  @IsOptional()
  tipoEntrega?: TipoEntrega;

  @ApiProperty({ example: 'Av. América #123, Edif. Los Álamos', required: false })
  @IsString({ message: 'La dirección debe ser un texto válido' })
  @IsOptional()
  direccion?: string;

  @ApiProperty({ example: 'Frente al parque central', required: false })
  @IsString({ message: 'La referencia debe ser un texto válido' })
  @IsOptional()
  referencia?: string;

  @ApiProperty({ example: '77123456', required: false })
  @IsString({ message: 'El teléfono de contacto debe ser un texto válido' })
  @IsOptional()
  telefonoContacto?: string;

  @ApiProperty({ example: 20.0, required: false })
  @Type(() => Number)
  @IsNumber({}, { message: 'El costo de envío debe ser un número válido' })
  @IsOptional()
  costoDelivery?: number;

  @ApiProperty({ example: -19.043, required: false })
  @Type(() => Number)
  @IsNumber({}, { message: 'La latitud debe ser un número válido' })
  @IsOptional()
  latitud?: number;

  @ApiProperty({ example: -65.259, required: false })
  @Type(() => Number)
  @IsNumber({}, { message: 'La longitud debe ser un número válido' })
  @IsOptional()
  longitud?: number;

  @ApiProperty({ example: 'data:image/png;base64,...', required: false })
  @IsString({ message: 'El comprobante QR debe ser un texto válido' })
  @IsOptional()
  comprobanteQr?: string;

  @ApiProperty({ type: [DetalleVentaItemDto] })
  @IsArray({ message: 'Los detalles de la venta deben ser una lista válida' })
  @ValidateNested({ each: true })
  @Type(() => DetalleVentaItemDto)
  detalles: DetalleVentaItemDto[];

  @ApiProperty({ type: [PagoItemDto], required: false })
  @IsArray({ message: 'Los pagos deben ser una lista válida' })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => PagoItemDto)
  pagos?: PagoItemDto[];
}
