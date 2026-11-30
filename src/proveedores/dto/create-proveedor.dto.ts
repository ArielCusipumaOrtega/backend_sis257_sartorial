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

export class CreateProveedorDto {
  @ApiProperty({ example: 'Sartoria Milano SpA' })
  @Transform(trimString)
  @IsString({ message: 'El nombre del proveedor debe ser un texto válido' })
  @IsNotEmpty({ message: 'La razón social del proveedor es obligatoria' })
  @MinLength(3, { message: 'La razón social debe tener al menos 3 caracteres' })
  @MaxLength(150, { message: 'La razón social no puede superar los 150 caracteres' })
  nombre: string;

  @ApiProperty({ example: '1029384756', required: false })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsString({ message: 'El NIT debe ser un texto válido' })
  @MinLength(4, { message: 'El NIT debe tener al menos 4 caracteres' })
  @MaxLength(50, { message: 'El NIT no puede superar los 50 caracteres' })
  @Matches(/^[A-Z0-9-]+$/, { message: 'El NIT solo permite números, letras mayúsculas y guiones' })
  nit?: string;

  @ApiProperty({ example: '+39 02 1234567', required: false })
  @Transform(trimString)
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsString({ message: 'El teléfono debe ser un texto válido' })
  @MinLength(7, { message: 'El teléfono debe tener al menos 7 caracteres' })
  @MaxLength(20, { message: 'El teléfono no puede superar los 20 caracteres' })
  @Matches(/^[0-9+\-\s()]+$/, { message: 'Ingrese un teléfono válido' })
  telefono?: string;

  @ApiProperty({ example: 'contacto@sartoriamilano.it', required: false })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsOptional()
  @ValidateIf((_, value) => value !== '' && value !== null && value !== undefined)
  @IsEmail({}, { message: 'Ingrese un correo electrónico válido' })
  @MaxLength(100, { message: 'El correo no puede superar los 100 caracteres' })
  correo?: string;

  @ApiProperty({ example: 'Via Monte Napoleone 8, Milán', required: false })
  @Transform(trimString)
  @IsString({ message: 'La dirección debe ser un texto válido' })
  @MaxLength(255, { message: 'La dirección no puede superar los 255 caracteres' })
  @IsOptional()
  direccion?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  @IsOptional()
  estado?: boolean;
}
