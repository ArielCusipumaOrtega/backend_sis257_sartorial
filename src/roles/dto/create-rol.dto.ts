import { IsNotEmpty, IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateRolDto {
  @ApiProperty({ example: 'ADMIN' })
  @IsString({ message: 'El nombre del rol debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre del rol es obligatorio' })
  nombre: string;

  @ApiProperty({ example: 'Administrador con acceso completo' })
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @IsOptional()
  descripcion?: string;
}
