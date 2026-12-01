import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MetodosPagoService } from './metodos-pago.service';
import { MetodoPago } from './entities/metodo-pago.entity';

describe('MetodosPagoService', () => {
  let service: MetodosPagoService;
  let repo: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = {
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      find: jest.fn().mockResolvedValue([{ id: 1, nombre: 'Efectivo' }]),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [MetodosPagoService, { provide: getRepositoryToken(MetodoPago), useValue: repo }],
    }).compile();

    service = module.get<MetodosPagoService>(MetodosPagoService);
  });

  it('debe crear y listar métodos de pago', async () => {
    const created = await service.create({ nombre: 'QR Simple' } as any);
    expect(created.nombre).toBe('QR Simple');

    const list = await service.findAll();
    expect(list).toHaveLength(1);
  });

  it('debe retornar el método de pago o lanzar NotFoundException', async () => {
    repo.findOne.mockResolvedValueOnce({ id: 1, nombre: 'Efectivo' }).mockResolvedValueOnce(null);

    expect(await service.findOne(1)).toEqual({ id: 1, nombre: 'Efectivo' });
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });
});
