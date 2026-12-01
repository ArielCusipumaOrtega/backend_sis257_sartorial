import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PromocionesService } from './promociones.service';
import { Promocion } from './entities/promocion.entity';
import { Producto } from '../productos/entities/producto.entity';

describe('PromocionesService', () => {
  let service: PromocionesService;
  let promoRepo: Record<string, jest.Mock>;
  let prodRepo: Record<string, jest.Mock>;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };
    promoRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 5, ...e })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    prodRepo = {
      update: jest.fn().mockResolvedValue({ affected: 2 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PromocionesService,
        { provide: getRepositoryToken(Promocion), useValue: promoRepo },
        { provide: getRepositoryToken(Producto), useValue: prodRepo },
      ],
    }).compile();

    service = module.get<PromocionesService>(PromocionesService);
  });

  it('debe rechazar promociones cuya fecha fin sea anterior a la fecha inicio', async () => {
    qb.getOne.mockResolvedValue(null);

    await expect(
      service.create({
        nombre: 'Gala Invierno',
        descuento: 15,
        fechaInicio: '2026-12-10',
        fechaFin: '2026-12-01',
      } as any),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe crear promoción y aplicarla a productos específicos', async () => {
    qb.getOne.mockResolvedValue(null);
    promoRepo.findOne.mockResolvedValue({ id: 5, nombre: 'Black Tie 20%', productos: [] });

    const res = await service.create({
      nombre: 'Black Tie 20%',
      descuento: 20,
      fechaInicio: '2026-12-01',
      fechaFin: '2026-12-31',
      productoIds: [1, 2],
    } as any);

    expect(prodRepo.update).toHaveBeenCalledTimes(1);
    expect(res.id).toBe(5);
  });

  it('debe crear promoción aplicando a todas las prendas individuales cuando aplicarATodas=true', async () => {
    qb.getOne.mockResolvedValue(null);
    promoRepo.findOne.mockResolvedValue({ id: 5, nombre: 'Aniversario' });

    await service.create({
      nombre: 'Aniversario',
      descuento: 10,
      fechaInicio: '2026-12-01',
      fechaFin: '2026-12-15',
      aplicarATodas: true,
    } as any);

    expect(prodRepo.update).toHaveBeenCalledWith(
      { esCombo: false, estado: true },
      { promocionId: 5 },
    );
  });

  it('debe desvincular productos al eliminar una promoción y restaurarla', async () => {
    const promo = {
      id: 5,
      nombre: 'Promo',
      estado: true,
      fechaInicio: new Date('2026-12-01'),
      fechaFin: new Date('2026-12-31'),
    };
    promoRepo.findOne.mockResolvedValue(promo);

    await service.remove(5);
    expect(prodRepo.update).toHaveBeenCalledWith({ promocionId: 5 }, { promocionId: null });
    expect(promoRepo.softRemove).toHaveBeenCalledWith(promo);

    const restored = await service.restore(5);
    expect(restored.estado).toBe(true);
  });

  it('debe lanzar NotFoundException si la promoción no existe', async () => {
    promoRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });
});
