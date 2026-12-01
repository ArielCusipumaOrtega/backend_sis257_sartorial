import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MedidasClienteService } from './medidas-cliente.service';
import { MedidaCliente } from './entities/medida-cliente.entity';
import { Cliente } from '../clientes/entities/cliente.entity';

describe('MedidasClienteService', () => {
  let service: MedidasClienteService;
  let medidaRepo: Record<string, jest.Mock>;
  let clienteRepo: Record<string, jest.Mock>;

  beforeEach(async () => {
    medidaRepo = {
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 10, ...e })),
      find: jest.fn(),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    clienteRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedidasClienteService,
        { provide: getRepositoryToken(MedidaCliente), useValue: medidaRepo },
        { provide: getRepositoryToken(Cliente), useValue: clienteRepo },
      ],
    }).compile();

    service = module.get<MedidasClienteService>(MedidasClienteService);
  });

  it('debe crear una ficha antropométrica si el cliente existe', async () => {
    clienteRepo.findOne.mockResolvedValue({ id: 1, nombre: 'Carlos' });

    const res = await service.create({
      clienteId: 1,
      pecho: 100,
      cintura: 84,
      cadera: 98,
      ajustePreferido: 'Tailored Fit',
    } as any);

    expect(res.id).toBe(10);
    expect(medidaRepo.save).toHaveBeenCalled();
  });

  it('debe lanzar NotFoundException si el cliente no existe al crear medidas', async () => {
    clienteRepo.findOne.mockResolvedValue(null);

    await expect(service.create({ clienteId: 99 } as any)).rejects.toThrow(NotFoundException);
  });

  it('debe consultar la última ficha y actualizar o restaurar medidas', async () => {
    const ficha = { id: 10, clienteId: 1, pecho: 100 };
    medidaRepo.findOne.mockResolvedValue(ficha);

    const ultima = await service.findUltimaByCliente(1);
    expect(ultima).toEqual(ficha);

    const updated = await service.update(10, { pecho: 102 } as any);
    expect(updated.pecho).toBe(102);

    await service.restore(10);
    expect(medidaRepo.restore).toHaveBeenCalledWith(10);
  });
});
