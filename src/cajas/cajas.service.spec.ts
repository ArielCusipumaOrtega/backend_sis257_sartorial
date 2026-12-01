import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CajasService } from './cajas.service';
import { Caja } from './entities/caja.entity';
import { AuditoriaService } from '../auditoria/auditoria.service';

describe('CajasService', () => {
  let service: CajasService;
  let repo: Record<string, jest.Mock>;
  let auditoriaService: { registrar: jest.Mock };
  const usuarioMock: any = { id: 2, nombre: 'Mauricio', apellido: 'Castillo' };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((dto) => dto),
      save: jest.fn((e) => Promise.resolve({ id: 1, ...e })),
    };
    auditoriaService = { registrar: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CajasService,
        { provide: getRepositoryToken(Caja), useValue: repo },
        { provide: AuditoriaService, useValue: auditoriaService },
      ],
    }).compile();

    service = module.get<CajasService>(CajasService);
  });

  it('debe abrir una nueva caja si el usuario no tiene caja activa', async () => {
    repo.findOne.mockResolvedValue(null);

    const caja = await service.abrirCaja({ montoApertura: 500, observaciones: 'Turno mañana' }, usuarioMock);

    expect(caja.estado).toBe('Abierta');
    expect(caja.montoApertura).toBe(500);
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      'Mauricio Castillo',
      'CREAR',
      'cajas_apertura',
      1,
      { montoApertura: 500 },
      2,
    );
  });

  it('debe impedir abrir una segunda caja simultánea', async () => {
    repo.findOne.mockResolvedValue({ id: 1, estado: 'Abierta' });

    await expect(service.abrirCaja({ montoApertura: 300 }, usuarioMock)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('debe cerrar una caja calculando la diferencia de arqueo correctamente', async () => {
    repo.findOne.mockResolvedValue({
      id: 1,
      estado: 'Abierta',
      montoApertura: 500,
      ventasEfectivo: 1200,
      observaciones: 'Inicio normal',
    });

    const cerrada = await service.cerrarCaja(1, { montoCierre: 1750, observaciones: 'Sobrante' }, usuarioMock);

    expect(cerrada.estado).toBe('Cerrada');
    expect(cerrada.diferencia).toBe(50);
    expect(cerrada.observaciones).toBe('Inicio normal | Sobrante');
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      'Mauricio Castillo',
      'EDITAR',
      'cajas_cierre',
      1,
      { montoCierre: 1750, diferencia: 50 },
      2,
    );
  });

  it('debe lanzar error al cerrar caja inexistente o ya cerrada', async () => {
    repo.findOne.mockResolvedValueOnce(null);
    await expect(service.cerrarCaja(99, { montoCierre: 100 }, usuarioMock)).rejects.toThrow(
      NotFoundException,
    );

    repo.findOne.mockResolvedValueOnce({ id: 1, estado: 'Cerrada' });
    await expect(service.cerrarCaja(1, { montoCierre: 100 }, usuarioMock)).rejects.toThrow(
      BadRequestException,
    );
  });
});
