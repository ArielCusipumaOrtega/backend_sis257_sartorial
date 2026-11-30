import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Promocion } from './entities/promocion.entity';
import { Producto } from '../productos/entities/producto.entity';
import { CreatePromocionDto } from './dto/create-promocion.dto';
import { UpdatePromocionDto } from './dto/update-promocion.dto';

@Injectable()
export class PromocionesService {
  constructor(
    @InjectRepository(Promocion)
    private readonly promocionRepository: Repository<Promocion>,
    @InjectRepository(Producto)
    private readonly productoRepository: Repository<Producto>,
  ) {}

  private parsearFechaFin(valor: string): Date {
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      return new Date(`${valor}T23:59:59.999Z`);
    }
    return new Date(valor);
  }

  async create(createPromocionDto: CreatePromocionDto) {
    const { productoIds, aplicarATodas, ...data } = createPromocionDto;
    const nombre = data.nombre.trim();

    const existente = await this.promocionRepository
      .createQueryBuilder('pr')
      .where('LOWER(pr.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
    if (existente) {
      throw new BadRequestException(`La promoción "${nombre}" ya está registrada`);
    }

    const fechaInicio = new Date(data.fechaInicio);
    const fechaFin = this.parsearFechaFin(data.fechaFin);
    if (fechaFin < fechaInicio) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la fecha de inicio');
    }

    const promocion = this.promocionRepository.create({
      ...data,
      nombre,
      fechaInicio,
      fechaFin,
    });
    const saved = await this.promocionRepository.save(promocion);

    if (aplicarATodas) {
      await this.productoRepository.update(
        { esCombo: false, estado: true },
        { promocionId: saved.id },
      );
    } else if (productoIds && productoIds.length > 0) {
      await this.productoRepository.update(
        { id: In(productoIds) },
        { promocionId: saved.id },
      );
    }
    return this.findOne(saved.id);
  }

  findAll(conInactivos: boolean = false) {
    return this.promocionRepository.find({
      relations: ['productos'],
      order: { id: 'DESC' },
      withDeleted: conInactivos,
    });
  }

  async findOne(id: number) {
    const promocion = await this.promocionRepository.findOne({
      where: { id },
      relations: ['productos'],
    });
    if (!promocion) throw new NotFoundException(`Promoción con ID ${id} no encontrada`);
    return promocion;
  }

  async update(id: number, updatePromocionDto: UpdatePromocionDto) {
    const promocion = await this.findOne(id);
    const { productoIds, aplicarATodas, ...data } = updatePromocionDto;

    if (data.nombre !== undefined) {
      const nombre = data.nombre.trim();
      const existente = await this.promocionRepository
        .createQueryBuilder('pr')
        .where('LOWER(pr.nombre) = LOWER(:nombre)', { nombre })
        .andWhere('pr.id != :id', { id })
        .getOne();
      if (existente) {
        throw new BadRequestException(`La promoción "${nombre}" ya está registrada`);
      }
      data.nombre = nombre;
    }

    const fechaInicioFinal = data.fechaInicio ? new Date(data.fechaInicio) : new Date(promocion.fechaInicio);
    const fechaFinFinal = data.fechaFin ? this.parsearFechaFin(data.fechaFin) : new Date(promocion.fechaFin);
    if (fechaFinFinal < fechaInicioFinal) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la fecha de inicio');
    }

    if (data.fechaInicio) data.fechaInicio = fechaInicioFinal as any;
    if (data.fechaFin) data.fechaFin = fechaFinFinal as any;

    Object.assign(promocion, data);
    const saved = await this.promocionRepository.save(promocion);

    if (aplicarATodas) {
      await this.productoRepository.update({ promocionId: id }, { promocionId: null });
      await this.productoRepository.update({ esCombo: false, estado: true }, { promocionId: id });
    } else if (productoIds !== undefined) {
      // Desvincular productos previos
      await this.productoRepository.update({ promocionId: id }, { promocionId: null });
      if (productoIds.length > 0) {
        await this.productoRepository.update({ id: In(productoIds) }, { promocionId: id });
      }
    }
    return this.findOne(saved.id);
  }

  async remove(id: number) {
    const promocion = await this.findOne(id);
    promocion.estado = false;
    await this.promocionRepository.save(promocion);
    await this.productoRepository.update({ promocionId: id }, { promocionId: null });
    return this.promocionRepository.softRemove(promocion);
  }

  async restore(id: number) {
    const promocion = await this.promocionRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!promocion) throw new NotFoundException(`Promoción con ID ${id} no encontrada`);
    await this.promocionRepository.restore(id);
    promocion.estado = true;
    return this.promocionRepository.save(promocion);
  }
}
