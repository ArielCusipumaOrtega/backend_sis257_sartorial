import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PagosService } from './pagos.service';
import { Pago } from './entities/pago.entity';

describe('PagosService', () => {
  let service: PagosService;
  let repo: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = {
      find: jest.fn().mockResolvedValue([{ id: 1, monto: 1200 }]),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PagosService, { provide: getRepositoryToken(Pago), useValue: repo }],
    }).compile();

    service = module.get<PagosService>(PagosService);
  });

  it('debe listar pagos ordenados por fecha descendente', async () => {
    const res = await service.findAll();
    expect(res).toHaveLength(1);
    expect(repo.find).toHaveBeenCalledWith({
      relations: ['metodoPago', 'venta', 'venta.cliente'],
      order: { fecha: 'DESC' },
    });
  });

  it('debe encontrar un pago por ID o lanzar NotFoundException', async () => {
    repo.findOne.mockResolvedValueOnce({ id: 1, monto: 1200 }).mockResolvedValueOnce(null);

    expect(await service.findOne(1)).toEqual({ id: 1, monto: 1200 });
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
