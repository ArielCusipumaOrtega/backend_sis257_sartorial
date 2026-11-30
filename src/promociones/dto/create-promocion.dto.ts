import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePromocionDto {
  @ApiProperty({ example: 'Descuento Temporada de Bodas' })
  @Transform(trimString)
  @IsString({ message: 'El nombre de la promoción debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre de la promoción es obligatorio' })
  @MinLength(3, { message: 'El nombre de la promoción debe tener al menos 3 caracteres' })
  @MaxLength(150, { message: 'El nombre de la promoción no puede superar los 150 caracteres' })
  nombre: string;

  @ApiProperty({ example: '15% de descuento en trajes completos y esmóquines', required: false })
  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @MaxLength(500, { message: 'La descripción no puede superar los 500 caracteres' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: 15.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El porcentaje de descuento debe ser un número válido' })
  @Min(1, { message: 'El descuento debe ser al menos del 1%' })
  @Max(99, { message: 'El descuento no puede superar el 99%' })
  descuento: number;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateString({}, { message: 'La fecha de inicio no es válida' })
  fechaInicio: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString({}, { message: 'La fecha de fin no es válida' })
  fechaFin: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;

  @ApiProperty({ example: false, required: false, description: 'Si es true, aplica la promoción a todas las prendas activas del catálogo' })
  @IsBoolean({ message: 'El campo aplicarATodas debe ser verdadero o falso' })
  @IsOptional()
  aplicarATodas?: boolean;

  @ApiProperty({ example: [1, 2, 3], required: false })
  @IsArray({ message: 'La lista de prendas debe ser un arreglo de identificadores' })
  @IsInt({ each: true, message: 'Cada prenda seleccionada debe tener un ID entero válido' })
  @Min(1, { each: true, message: 'Cada prenda seleccionada debe tener un ID válido' })
  @IsOptional()
  productoIds?: number[];
}
