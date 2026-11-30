import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateClienteDto {
  @ApiProperty({ example: 'Sebastián' })
  @Transform(trimString)
  @IsString({ message: 'El nombre debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre del cliente es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre no puede superar los 100 caracteres' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/, {
    message: 'El nombre solo puede contener letras y espacios',
  })
  nombre: string;

  @ApiProperty({ example: 'Montenegro' })
  @Transform(trimString)
  @IsString({ message: 'El apellido debe ser un texto válido' })
  @IsNotEmpty({ message: 'El apellido del cliente es obligatorio' })
  @MinLength(2, { message: 'El apellido debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El apellido no puede superar los 100 caracteres' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/, {
    message: 'El apellido solo puede contener letras y espacios',
  })
  apellido: string;

  @ApiProperty({ example: '4928172', required: false })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsString({ message: 'El CI/NIT debe ser un texto válido' })
  @MinLength(4, { message: 'El CI/NIT debe tener al menos 4 caracteres' })
  @MaxLength(50, { message: 'El CI/NIT no puede superar los 50 caracteres' })
  @Matches(/^[A-Z0-9-]+$/, { message: 'El CI/NIT solo permite números, letras mayúsculas y guiones' })
  ciNit?: string;

  @ApiProperty({ example: '77123456', required: false })
  @Transform(trimString)
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsString({ message: 'El teléfono debe ser un texto válido' })
  @MinLength(7, { message: 'El teléfono debe tener al menos 7 caracteres' })
  @MaxLength(20, { message: 'El teléfono no puede superar los 20 caracteres' })
  @Matches(/^[0-9+\-\s()]+$/, { message: 'Ingrese un número de teléfono válido' })
  telefono?: string;

  @ApiProperty({ example: 'sebastian@ejemplo.com', required: false })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsEmail({}, { message: 'Ingrese un correo electrónico válido' })
  @MaxLength(100, { message: 'El correo no puede superar los 100 caracteres' })
  correo?: string;

  @ApiProperty({ example: 'Av. Las Palmas #450', required: false })
  @Transform(trimString)
  @IsString({ message: 'La dirección debe ser un texto válido' })
  @MaxLength(255, { message: 'La dirección no puede superar los 255 caracteres' })
  @IsOptional()
  direccion?: string;

  @ApiProperty({ example: '40R', required: false })
  @Transform(trimString)
  @IsString({ message: 'La preferencia de talla debe ser un texto válido' })
  @MaxLength(50, { message: 'La preferencia de talla no puede superar los 50 caracteres' })
  @IsOptional()
  preferenciaTalla?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;
}
