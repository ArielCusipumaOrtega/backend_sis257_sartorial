import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ComboItemDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'El ID de la prenda debe ser un número entero válido' })
  @Min(1, { message: 'Seleccione una prenda válida' })
  productoId: number;

  @ApiProperty({ example: 1 })
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad por prenda debe ser al menos 1' })
  cantidad: number;
}

export class CreateComboDto {
  @ApiProperty({ example: 'Outfit Gala Black Tie Completo' })
  @Transform(trimString)
  @IsString({ message: 'El nombre del outfit debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre del outfit es obligatorio' })
  @MinLength(3, { message: 'El nombre del outfit debe tener al menos 3 caracteres' })
  @MaxLength(200, { message: 'El nombre del outfit no puede superar los 200 caracteres' })
  nombre: string;

  @ApiProperty({ example: 'Esmóquin de solapa satín + Camisa Smoking + Moño de Seda + Mancuernillas + Zapatos Oxford' })
  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: 'OUTFIT-GALA-01' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString({ message: 'El código SKU debe ser un texto válido' })
  @IsNotEmpty({ message: 'El código SKU es obligatorio' })
  @MinLength(3, { message: 'El código SKU debe tener al menos 3 caracteres' })
  @MaxLength(50, { message: 'El código SKU no puede superar los 50 caracteres' })
  @Matches(/^[A-Z0-9][A-Z0-9._/-]*$/, {
    message: 'El código SKU solo permite letras mayúsculas, números y separadores (-, _, ., /)',
  })
  codigo: string;

  @ApiProperty({ example: 3800.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de venta debe ser un número válido (máximo 2 decimales)' })
  @Min(0.01, { message: 'El precio de venta debe ser mayor a 0' })
  @Max(99999999.99, { message: 'El precio de venta excede el límite permitido' })
  precioVenta: number;

  @ApiProperty({ example: 2000.0, required: false })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de compra debe ser un número válido (máximo 2 decimales)' })
  @Min(0, { message: 'El precio de compra no puede ser negativo' })
  @Max(99999999.99, { message: 'El precio de compra excede el límite permitido' })
  @IsOptional()
  precioCompra?: number;

  @ApiProperty({ example: 5, required: false })
  @IsInt({ message: 'El stock inicial debe ser un número entero' })
  @Min(1, { message: 'El stock inicial debe ser al menos 1' })
  @IsOptional()
  stock?: number;

  @ApiProperty({ example: 'https://images.unsplash.com/...', required: false })
  @Transform(trimString)
  @IsString({ message: 'La imagen debe ser una URL válida' })
  @MaxLength(500, { message: 'La URL de la imagen no puede superar los 500 caracteres' })
  @Matches(/^$|^\/uploads\/.+|^https?:\/\/.+/i, {
    message: 'La imagen debe ser una URL válida (http:// o https://) o un archivo subido',
  })
  @IsOptional()
  imagen?: string;

  @ApiProperty({ type: [ComboItemDto] })
  @IsArray({ message: 'Debe incluir la lista de prendas del outfit' })
  @ArrayMinSize(1, { message: 'Debe incluir al menos una prenda en el outfit' })
  @ValidateNested({ each: true })
  @Type(() => ComboItemDto)
  items: ComboItemDto[];
}
