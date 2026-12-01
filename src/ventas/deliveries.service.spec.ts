import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeliveriesService } from './deliveries.service';
import { Delivery } from './entities/delivery.entity';

describe('DeliveriesService', () => {
  let service: DeliveriesService;
  let repo: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = {
      find: jest.fn().mockResolvedValue([{ id: 1, estado: 'Pendiente' }]),
      findOne: jest.fn(),
      save: jest.fn((e) => Promise.resolve(e)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [DeliveriesService, { provide: getRepositoryToken(Delivery), useValue: repo }],
    }).compile();

    service = module.get<DeliveriesService>(DeliveriesService);
  });

  it('debe listar todos los envíos', async () => {
    const res = await service.findAll();
    expect(res).toHaveLength(1);
  });

  it('debe actualizar el estado de un delivery existente', async () => {
    repo.findOne.mockResolvedValue({ id: 1, estado: 'Pendiente' });
    const updated = await service.updateEstado(1, 'En Camino');
    expect(updated.estado).toBe('En Camino');
    expect(repo.save).toHaveBeenCalled();
  });

  it('debe lanzar NotFoundException si el delivery no existe', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });
});
