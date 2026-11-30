import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateMarcaDto {
  @ApiProperty({ example: 'Ermenegildo Zegna' })
  @Transform(trimString)
  @IsString({ message: 'El nombre de la marca debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre de la firma o marca es obligatorio' })
  @MinLength(2, { message: 'El nombre de la marca debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre de la marca no puede superar los 100 caracteres' })
  nombre: string;

  @ApiProperty({ example: 'Italia' })
  @Transform(trimString)
  @IsString({ message: 'El país de origen debe ser un texto válido' })
  @IsNotEmpty({ message: 'El país de procedencia es obligatorio' })
  @MaxLength(100, { message: 'El país de origen no puede superar los 100 caracteres' })
  paisOrigen: string;

  @ApiProperty({ example: 'Casa de alta costura y sastrería de lujo italiana', required: false })
  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @MaxLength(500, { message: 'La reseña no puede superar los 500 caracteres' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;
}
