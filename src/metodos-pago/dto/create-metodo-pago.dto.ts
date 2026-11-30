import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMetodoPagoDto {
  @ApiProperty({ example: 'Efectivo' })
  @IsString({ message: 'El nombre del método de pago debe ser un texto válido' })
  @IsNotEmpty({ message: 'El nombre del método de pago es obligatorio' })
  nombre: string;

  @ApiProperty({ example: 'Pago en billetes y monedas en caja', required: false })
  @IsString({ message: 'La descripción debe ser un texto válido' })
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean({ message: 'El estado activo debe ser verdadero o falso' })
  @IsOptional()
  activo?: boolean;
}
