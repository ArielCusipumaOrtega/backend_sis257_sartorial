import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AperturaCajaDto {
  @ApiProperty({ example: 500.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El monto de apertura debe ser un número válido (máximo 2 decimales)' })
  @Min(0, { message: 'El monto de apertura no puede ser negativo' })
  @Max(99999999.99, { message: 'El monto de apertura excede el límite permitido' })
  @IsNotEmpty({ message: 'El monto de apertura es obligatorio' })
  montoApertura: number;

  @ApiProperty({ example: 'Apertura de turno mañana en boutique', required: false })
  @Transform(trimString)
  @IsString({ message: 'Las observaciones deben ser un texto válido' })
  @MaxLength(300, { message: 'Las observaciones no pueden superar los 300 caracteres' })
  @IsOptional()
  observaciones?: string;
}

export class CierreCajaDto {
  @ApiProperty({ example: 3450.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El monto de cierre debe ser un número válido (máximo 2 decimales)' })
  @Min(0, { message: 'El monto de cierre no puede ser negativo' })
  @Max(99999999.99, { message: 'El monto de cierre excede el límite permitido' })
  @IsNotEmpty({ message: 'El monto de cierre es obligatorio' })
  montoCierre: number;

  @ApiProperty({ example: 'Cierre de turno sin novedades', required: false })
  @Transform(trimString)
  @IsString({ message: 'Las observaciones deben ser un texto válido' })
  @MaxLength(300, { message: 'Las observaciones no pueden superar los 300 caracteres' })
  @IsOptional()
  observaciones?: string;
}
