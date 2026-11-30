import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin' })
  @IsString({ message: 'El usuario debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre de usuario es obligatorio' })
  usuario: string;

  @ApiProperty({ example: 'admin123' })
  @IsString({ message: 'La contraseña debe ser un texto válido' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  clave: string;
}
