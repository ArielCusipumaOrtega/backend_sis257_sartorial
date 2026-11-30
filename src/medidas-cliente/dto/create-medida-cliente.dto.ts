import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateMedidaClienteDto {
  @ApiProperty({ description: 'ID del cliente al que corresponden las medidas', example: 1 })
  @IsNotEmpty({ message: 'El cliente es obligatorio' })
  @IsInt({ message: 'El identificador de cliente debe ser entero' })
  @Min(1, { message: 'Seleccione un cliente válido' })
  clienteId: number;

  @ApiPropertyOptional({ description: 'Circunferencia de pecho en cm', example: 104.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El pecho debe ser un número válido' })
  @Min(60, { message: 'El pecho debe ser al menos 60 cm' })
  @Max(180, { message: 'El pecho no puede superar 180 cm' })
  pecho?: number;

  @ApiPropertyOptional({ description: 'Circunferencia de cintura en cm', example: 88.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La cintura debe ser un número válido' })
  @Min(50, { message: 'La cintura debe ser al menos 50 cm' })
  @Max(170, { message: 'La cintura no puede superar 170 cm' })
  cintura?: number;

  @ApiPropertyOptional({ description: 'Circunferencia de cadera en cm', example: 98.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La cadera debe ser un número válido' })
  @Min(60, { message: 'La cadera debe ser al menos 60 cm' })
  @Max(180, { message: 'La cadera no puede superar 180 cm' })
  cadera?: number;

  @ApiPropertyOptional({ description: 'Ancho de hombro a hombro en cm', example: 46.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Hombro a hombro debe ser un número válido' })
  @Min(30, { message: 'Hombro a hombro debe ser al menos 30 cm' })
  @Max(70, { message: 'Hombro a hombro no puede superar 70 cm' })
  hombroAHombro?: number;

  @ApiPropertyOptional({ description: 'Largo de manga desde hombro a muñeca en cm', example: 64.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El largo de manga debe ser un número válido' })
  @Min(45, { message: 'El largo de manga debe ser al menos 45 cm' })
  @Max(90, { message: 'El largo de manga no puede superar 90 cm' })
  largoManga?: number;

  @ApiPropertyOptional({ description: 'Circunferencia de cuello en cm', example: 41.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El cuello debe ser un número válido' })
  @Min(28, { message: 'El cuello debe ser al menos 28 cm' })
  @Max(60, { message: 'El cuello no puede superar 60 cm' })
  cuello?: number;

  @ApiPropertyOptional({ description: 'Tiro de pantalón en cm', example: 27.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El tiro de pantalón debe ser un número válido' })
  @Min(18, { message: 'El tiro de pantalón debe ser al menos 18 cm' })
  @Max(45, { message: 'El tiro de pantalón no puede superar 45 cm' })
  tiroPantalon?: number;

  @ApiPropertyOptional({ description: 'Largo de entrepierna en cm', example: 82.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El largo de entrepierna debe ser un número válido' })
  @Min(55, { message: 'El largo de entrepierna debe ser al menos 55 cm' })
  @Max(110, { message: 'El largo de entrepierna no puede superar 110 cm' })
  largoEntrepierna?: number;

  @ApiPropertyOptional({ description: 'Ancho de basta en cm', example: 19.0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La basta debe ser un número válido' })
  @Min(12, { message: 'La basta debe ser al menos 12 cm' })
  @Max(35, { message: 'La basta no puede superar 35 cm' })
  bastas?: number;

  @ApiPropertyOptional({ description: 'Ajuste preferido', example: 'Tailored Fit' })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'El ajuste preferido debe ser un texto válido' })
  @MaxLength(50, { message: 'El ajuste preferido no puede superar los 50 caracteres' })
  ajustePreferido?: string;

  @ApiPropertyOptional({ description: 'Observaciones de sastrería o compostura', example: 'Caída de hombro derecho regular' })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'Las observaciones deben ser un texto válido' })
  @MaxLength(500, { message: 'Las observaciones no pueden superar los 500 caracteres' })
  observaciones?: string;

  @ApiPropertyOptional({ description: 'Sastre o asesor encargado', example: 'Maestro Sastre V. Hugo' })
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'El nombre del sastre debe ser un texto válido' })
  @MaxLength(100, { message: 'El nombre del sastre no puede superar los 100 caracteres' })
  sastre?: string;

  @ApiPropertyOptional({ description: 'Fecha de la toma de medidas', example: '2026-11-18' })
  @IsOptional()
  @IsString({ message: 'La fecha de medición debe ser un texto válido' })
  fechaMedicion?: string;
}
