import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCategoriaDto {
  @ApiProperty({ example: 'Trajes de Etiqueta' })
  @Transform(trimString)
  @IsString({ message: 'El nombre de la categoría debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre de la categoría es obligatorio' })
  @MinLength(3, { message: 'El nombre de la categoría debe tener al menos 3 caracteres' })
  @MaxLength(100, { message: 'El nombre de la categoría no puede superar los 100 caracteres' })
  nombre: string;

  @ApiProperty({ example: 'Trajes completos de dos y tres piezas, esmóquines y trajes de gala' })
  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @MaxLength(255, { message: 'La descripción no puede superar los 255 caracteres' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: 'https://images.unsplash.com/...', required: false })
  @Transform(trimString)
  @IsString({ message: 'La imagen debe ser una URL válida' })
  @MaxLength(500, { message: 'La URL de la imagen no puede superar los 500 caracteres' })
  @Matches(/^$|^\/uploads\/.+|^https?:\/\/.+/i, {
    message: 'La imagen debe ser una URL válida (http:// o https://) o un archivo subido',
  })
  @IsOptional()
  imagen?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;
}
