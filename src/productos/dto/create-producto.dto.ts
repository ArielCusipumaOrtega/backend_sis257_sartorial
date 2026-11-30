import {
  IsBoolean,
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
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateProductoDto {
  @ApiProperty({ example: 'Traje Dos Piezas Lana Super 130s Slim Fit' })
  @Transform(trimString)
  @IsString({ message: 'El nombre debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre comercial de la prenda es obligatorio' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  @MaxLength(200, { message: 'El nombre no puede superar los 200 caracteres' })
  nombre: string;

  @ApiProperty({ example: 'Confeccionado en paño italiano de lana virgen Super 130s, forro en cupro transpirable y solapa de muesca.', required: false })
  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: 'TRJ-ZEG-001' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString({ message: 'El código SKU debe ser un texto válido' })
  @IsNotEmpty({ message: 'El código SKU es obligatorio' })
  @MinLength(3, { message: 'El código SKU debe tener al menos 3 caracteres' })
  @MaxLength(50, { message: 'El código SKU no puede superar los 50 caracteres' })
  @Matches(/^[A-Z0-9][A-Z0-9._/-]*$/, {
    message: 'El código SKU solo permite letras mayúsculas, números y separadores (-, _, ., /)',
  })
  codigo: string;

  @ApiProperty({ example: 1200.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de compra debe ser un número válido (máximo 2 decimales)' })
  @Min(0, { message: 'El precio de compra no puede ser negativo' })
  @Max(99999999.99, { message: 'El precio de compra excede el límite permitido' })
  precioCompra: number;

  @ApiProperty({ example: 2450.0 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de venta debe ser un número válido (máximo 2 decimales)' })
  @Min(0.01, { message: 'El precio de venta debe ser mayor a 0' })
  @Max(99999999.99, { message: 'El precio de venta excede el límite permitido' })
  precioVenta: number;

  @ApiProperty({ example: 12 })
  @IsInt({ message: 'El stock debe ser un número entero' })
  @Min(0, { message: 'El stock no puede ser negativo' })
  stock: number;

  @ApiProperty({ example: 3, required: false })
  @IsInt({ message: 'El stock mínimo debe ser un número entero' })
  @Min(1, { message: 'El stock mínimo debe ser al menos 1' })
  @IsOptional()
  stockMinimo?: number;

  @ApiProperty({ example: 'https://images.unsplash.com/...', required: false })
  @Transform(trimString)
  @IsString({ message: 'La imagen debe ser una ruta o URL válida' })
  @MaxLength(500, { message: 'La URL de la imagen no puede superar los 500 caracteres' })
  @Matches(/^$|^\/uploads\/.+|^https?:\/\/.+/i, {
    message: 'La imagen debe ser una URL válida (http:// o https://) o un archivo subido',
  })
  @IsOptional()
  imagen?: string;

  // Atributos de sastrería boutique
  @ApiProperty({ example: '40R', required: false })
  @Transform(trimString)
  @IsString({ message: 'La talla debe ser un texto válido' })
  @IsNotEmpty({ message: 'La talla es obligatoria' })
  @MaxLength(50, { message: 'La talla no puede superar los 50 caracteres' })
  @IsOptional()
  talla?: string;

  @ApiProperty({ example: 'Azul Marino Imperial', required: false })
  @Transform(trimString)
  @IsString({ message: 'El color debe ser un texto válido' })
  @IsNotEmpty({ message: 'El color es obligatorio' })
  @MaxLength(50, { message: 'El color no puede superar los 50 caracteres' })
  @IsOptional()
  color?: string;

  @ApiProperty({ example: 'Lana Super 130s', required: false })
  @Transform(trimString)
  @IsString({ message: 'El material debe ser un texto válido' })
  @IsNotEmpty({ message: 'El material es obligatorio' })
  @MaxLength(100, { message: 'El material no puede superar los 100 caracteres' })
  @IsOptional()
  material?: string;

  @ApiProperty({ example: 'Slim Fit', required: false })
  @Transform(trimString)
  @IsString({ message: 'El corte debe ser un texto válido' })
  @IsNotEmpty({ message: 'El corte es obligatorio' })
  @MaxLength(50, { message: 'El corte no puede superar los 50 caracteres' })
  @IsOptional()
  corte?: string;

  @ApiProperty({ example: 'Caballeros', required: false })
  @Transform(trimString)
  @IsString({ message: 'El género debe ser un texto válido' })
  @MaxLength(50, { message: 'El género no puede superar los 50 caracteres' })
  @IsOptional()
  genero?: string;

  @ApiProperty({ example: false, required: false })
  @IsBoolean({ message: 'El campo esCombo debe ser verdadero o falso' })
  @IsOptional()
  esCombo?: boolean;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;

  @ApiProperty({ example: 1, required: false })
  @IsInt({ message: 'La categoría debe ser un identificador válido' })
  @Min(1, { message: 'Seleccione una categoría válida' })
  @IsOptional()
  categoriaId?: number;

  @ApiProperty({ example: 1, required: false })
  @IsInt({ message: 'La marca debe ser un identificador válido' })
  @Min(1, { message: 'Seleccione una marca válida' })
  @IsOptional()
  marcaId?: number;

  @ApiProperty({ example: 1, required: false })
  @IsInt({ message: 'El proveedor debe ser un identificador válido' })
  @Min(1, { message: 'Seleccione un proveedor válido' })
  @IsOptional()
  proveedorId?: number;

  @ApiProperty({ example: null, required: false })
  @IsInt({ message: 'La promoción debe ser un identificador válido' })
  @Min(1, { message: 'Seleccione una promoción válida' })
  @IsOptional()
  promocionId?: number;
}
