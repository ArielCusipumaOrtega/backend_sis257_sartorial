import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateUsuarioDto {
  @ApiProperty({ example: 'Alfonso' })
  @Transform(trimString)
  @IsString({ message: 'El nombre debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre no puede superar los 100 caracteres' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/, {
    message: 'El nombre solo puede contener letras y espacios',
  })
  nombre: string;

  @ApiProperty({ example: 'De La Vega' })
  @Transform(trimString)
  @IsString({ message: 'El apellido debe ser un texto válido' })
  @IsNotEmpty({ message: 'El apellido es obligatorio' })
  @MinLength(2, { message: 'El apellido debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El apellido no puede superar los 100 caracteres' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/, {
    message: 'El apellido solo puede contener letras y espacios',
  })
  apellido: string;

  @ApiProperty({ example: 'alfonso@prestige.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Ingrese un correo electrónico válido' })
  @MaxLength(100, { message: 'El correo electrónico no puede superar los 100 caracteres' })
  correo: string;

  @ApiProperty({ example: 'alfonso' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString({ message: 'El nombre de usuario debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre de usuario es obligatorio' })
  @MinLength(3, { message: 'El nombre de usuario debe tener al menos 3 caracteres' })
  @MaxLength(50, { message: 'El nombre de usuario no puede superar los 50 caracteres' })
  @Matches(/^[a-z0-9._-]+$/, {
    message: 'El nombre de usuario solo permite letras, números y (., _, -), sin espacios',
  })
  usuario: string;

  @ApiProperty({ example: 'secreto123' })
  @IsString({ message: 'La contraseña debe ser un texto válido' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  @MaxLength(100, { message: 'La contraseña no puede superar los 100 caracteres' })
  password: string;

  @ApiProperty({ example: 1 })
  @IsInt({ message: 'El rol debe ser un identificador entero válido' })
  @Min(1, { message: 'Seleccione un rol válido' })
  rolId: number;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;
}
