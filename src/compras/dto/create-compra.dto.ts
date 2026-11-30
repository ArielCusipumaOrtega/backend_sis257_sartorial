import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class DetalleCompraItemDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'El identificador de la prenda debe ser un número entero válido' })
  @Min(1, { message: 'Seleccione una prenda válida' })
  productoId: number;

  @ApiProperty({ example: 10 })
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad a ingresar debe ser al menos 1' })
  @Max(10000, { message: 'La cantidad no puede superar las 10,000 unidades por línea' })
  cantidad: number;

  @ApiProperty({ example: 1200.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El costo unitario debe ser un número válido (máximo 2 decimales)' })
  @Min(0.01, { message: 'El costo unitario debe ser mayor a 0' })
  @Max(99999999.99, { message: 'El costo unitario excede el límite permitido' })
  precio: number;
}

export class CreateCompraDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'Debe seleccionar un proveedor válido' })
  @Min(1, { message: 'Debe seleccionar un proveedor válido' })
  proveedorId: number;

  @ApiProperty({ example: 'Abastecimiento de trajes colección otoño/invierno', required: false })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Las observaciones deben ser un texto válido' })
  @MaxLength(500, { message: 'Las observaciones no pueden superar los 500 caracteres' })
  @IsOptional()
  observaciones?: string;

  @ApiProperty({ type: [DetalleCompraItemDto] })
  @IsArray({ message: 'Los detalles de la compra deben ser una lista válida' })
  @ArrayMinSize(1, { message: 'La compra debe contener al menos una prenda' })
  @ValidateNested({ each: true })
  @Type(() => DetalleCompraItemDto)
  detalles: DetalleCompraItemDto[];
}
