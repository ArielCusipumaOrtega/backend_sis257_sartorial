import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ClientesService } from './clientes.service';
import { Cliente } from './entities/cliente.entity';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PaginationDto } from '../common/dto/pagination.dto';

describe('ClientesService', () => {
  let service: ClientesService;
  let repo: Record<string, jest.Mock>;
  let auditoriaService: { registrar: jest.Mock };
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 1, nombre: 'Carlos' }], 1]),
    };
    repo = {
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      findOne: jest.fn(),
      softRemove: jest.fn((e) => Promise.resolve(e)),
      recover: jest.fn((e) => Promise.resolve(e)),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    auditoriaService = { registrar: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientesService,
        { provide: getRepositoryToken(Cliente), useValue: repo },
        { provide: AuditoriaService, useValue: auditoriaService },
      ],
    }).compile();

    service = module.get<ClientesService>(ClientesService);
  });

  it('debe crear un cliente y registrar auditoría', async () => {
    const res = await service.create(
      { nombre: 'Carlos', apellido: 'Roca', ciNit: '123456' } as any,
      { id: 1, nombre: 'Ariel', apellido: 'Cusipuma' } as any,
    );

    expect(res.id).toBe(1);
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      'Ariel Cusipuma',
      'CREAR',
      'clientes',
      1,
      expect.objectContaining({ nombre: 'Carlos' }),
      1,
    );
  });

  it('debe listar clientes con paginación y búsqueda', async () => {
    const dto = Object.assign(new PaginationDto(), { page: 1, limit: 10, search: 'Carlos' });
    const res: any = await service.findAll(dto);

    expect(qb.andWhere).toHaveBeenCalledWith(expect.stringContaining('ILIKE'), { s: '%Carlos%' });
    expect(res.total).toBe(1);
    expect(res.data).toHaveLength(1);
  });

  it('debe lanzar NotFoundException si no encuentra el cliente', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('debe eliminar lógicamente y restaurar un cliente con auditoría', async () => {
    const cliente = { id: 1, nombre: 'Carlos', apellido: 'Roca', estado: true };
    repo.findOne.mockResolvedValue(cliente);

    await service.remove(1);
    expect(cliente.estado).toBe(false);
    expect(repo.softRemove).toHaveBeenCalledWith(cliente);

    await service.restore(1);
    expect(cliente.estado).toBe(true);
    expect(repo.recover).toHaveBeenCalledWith(cliente);
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      'Sistema',
      'RESTAURAR',
      'clientes',
      1,
      expect.objectContaining({ restaurado: true }),
      undefined,
    );
  });
});
