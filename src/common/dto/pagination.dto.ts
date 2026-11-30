import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsOptional, IsInt, Min, Max, IsString, IsIn, IsBoolean } from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ description: 'Número de página (inicia en 1)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página debe ser un número entero' })
  @Min(1, { message: 'La página debe ser mayor o igual a 1' })
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Cantidad de registros por página', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El límite debe ser un número entero' })
  @Min(1, { message: 'El límite debe ser al menos 1' })
  @Max(100, { message: 'El límite no puede superar 100' })
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Término de búsqueda global' })
  @IsOptional()
  @IsString({ message: 'El término de búsqueda debe ser un texto válido' })
  search?: string;

  @ApiPropertyOptional({ description: 'Campo por el cual ordenar' })
  @IsOptional()
  @IsString({ message: 'El campo de ordenamiento debe ser un texto válido' })
  sortBy?: string;

  @ApiPropertyOptional({ description: 'Dirección del ordenamiento', enum: ['ASC', 'DESC'], default: 'DESC' })
  @IsOptional()
  @IsIn(['ASC', 'DESC', 'asc', 'desc'], { message: 'La dirección de ordenamiento debe ser ASC o DESC' })
  sortOrder?: 'ASC' | 'DESC' | 'asc' | 'desc' = 'DESC';

  @ApiPropertyOptional({ description: 'Incluir registros eliminados', default: false })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true || value === 1 || value === '1')
  @IsBoolean({ message: 'El parámetro conInactivos debe ser verdadero o falso' })
  conInactivos?: boolean = false;

  @ApiPropertyOptional({ description: 'Retornar todos sin paginar (para selectores y combos)', default: false })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true || value === 1 || value === '1')
  @IsBoolean({ message: 'El parámetro all debe ser verdadero o falso' })
  all?: boolean = false;
}
