import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateUsuarioDto } from './create-usuario.dto';

export class UpdateUsuarioDto extends PartialType(CreateUsuarioDto) {
  @ApiPropertyOptional({
    example: 'claveActual123',
    description: 'Contraseña actual requerida cuando se desea cambiar la contraseña',
  })
  @IsString({ message: 'La contraseña actual debe ser un texto válido' })
  @MaxLength(100, { message: 'La contraseña actual excede el límite permitido' })
  @IsOptional()
  currentPassword?: string;
}
