import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditoriaService } from './auditoria.service';
import { Auditoria } from './entities/auditoria.entity';

describe('AuditoriaService', () => {
  let service: AuditoriaService;
  let repo: Record<string, jest.Mock>;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 1, accion: 'CREAR' }], 1]),
    };
    repo = {
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditoriaService, { provide: getRepositoryToken(Auditoria), useValue: repo }],
    }).compile();

    service = module.get<AuditoriaService>(AuditoriaService);
  });

  it('debe serializar objetos en el detalle y aplicar nombre por defecto', async () => {
    const res = await service.registrar('', 'CREAR', 'productos', 5, { codigo: 'TRJ-001' }, 1);

    expect(res.usuarioNombre).toBe('Sistema Automático');
    expect(res.detalle).toBe(JSON.stringify({ codigo: 'TRJ-001' }));
    expect(res.registroId).toBe(5);
  });

  it('debe filtrar registros por tabla y acción', async () => {
    const res = await service.findAll(20, 0, 'ventas', 'CREAR');

    expect(qb.andWhere).toHaveBeenCalledWith('a.tabla ILIKE :tabla', { tabla: '%ventas%' });
    expect(qb.andWhere).toHaveBeenCalledWith('a.accion = :accion', { accion: 'CREAR' });
    expect(res).toEqual({ items: [{ id: 1, accion: 'CREAR' }], total: 1 });
  });
});
