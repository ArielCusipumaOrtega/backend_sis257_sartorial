import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AsesorEstiloService } from './asesor-estilo.service';
import { Producto } from '../productos/entities/producto.entity';
import { MedidaCliente } from '../medidas-cliente/entities/medida-cliente.entity';

describe('AsesorEstiloService', () => {
  let service: AsesorEstiloService;
  let productoRepo: { find: jest.Mock };
  let medidaRepo: { findOne: jest.Mock };

  const catalogoMock: any[] = [
    {
      id: 1,
      codigo: 'SMK-TOM-001',
      nombre: 'Esmóquin Gala Black Tie',
      precioVenta: 4000,
      stock: 4,
      talla: '40R',
      color: 'Negro',
      material: 'Lana Super 150s',
      corte: 'Tailored Fit',
      imagen: '/uploads/smk.jpg',
      esCombo: false,
      categoria: { nombre: 'Trajes' },
      marca: { nombre: 'Tom Ford' },
      promocion: {
        estado: true,
        descuento: 10,
        fechaInicio: new Date(Date.now() - 86400000),
        fechaFin: new Date(Date.now() + 86400000),
      },
    },
    {
      id: 2,
      codigo: 'BLZ-LIN-002',
      nombre: 'Blazer de Lino Italiano',
      precioVenta: 1800,
      stock: 6,
      talla: '40R',
      color: 'Beige',
      material: 'Lino Irlandés',
      corte: 'Slim Fit',
      imagen: '/uploads/blz.jpg',
      esCombo: false,
      categoria: { nombre: 'Blazers' },
      marca: { nombre: 'Canali' },
      promocion: null,
    },
  ];

  beforeEach(async () => {
    delete process.env.GEMINI_API_KEY;
    productoRepo = { find: jest.fn().mockResolvedValue(catalogoMock) };
    medidaRepo = { findOne: jest.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AsesorEstiloService,
        { provide: getRepositoryToken(Producto), useValue: productoRepo },
        { provide: getRepositoryToken(MedidaCliente), useValue: medidaRepo },
      ],
    }).compile();

    service = module.get<AsesorEstiloService>(AsesorEstiloService);
  });

  it('debe responder con el modo respaldo heurístico cuando no hay API key de Gemini', async () => {
    const res = await service.consultar({ mensaje: 'Tengo una boda de gala Black Tie esta noche' });

    expect(res.modeloUtilizado).toBe('Modo Respaldo Sastrería');
    expect(res.prendasRecomendadas.length).toBeGreaterThan(0);
    expect(res.prendasRecomendadas[0].codigo).toBe('SMK-TOM-001');
    expect(res.prendasRecomendadas[0].precioFinal).toBe(3600);
    expect(res.totalOutfit).toBe(3600);
  });

  it('debe seleccionar prendas de lino en respaldo para eventos de verano o jardín', async () => {
    const res = await service.consultar({ mensaje: 'Evento de verano en jardín con lino' });

    expect(res.modeloUtilizado).toBe('Modo Respaldo Sastrería');
    expect(res.prendasRecomendadas[0].codigo).toBe('BLZ-LIN-002');
  });

  it('debe consultar medidas del cliente y enriquecer respuesta JSON válida de Gemini', async () => {
    medidaRepo.findOne.mockResolvedValue({
      clienteId: 5,
      pecho: 100,
      cintura: 84,
      cadera: 98,
      hombroAHombro: 46,
      largoManga: 64,
      cuello: 40,
      ajustePreferido: 'Tailored Fit',
      cliente: { nombre: 'Carlos', apellido: 'Roca' },
    });

    (service as any).ai = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: JSON.stringify({
            saludo: 'Estimado Carlos, un honor asesorarle.',
            analisisProtocolo: 'Protocolo Black Tie nocturno.',
            prendasRecomendadas: [
              { id: 1, codigo: 'SMK-TOM-001', motivo: 'Ideal para su silueta Tailored Fit.' },
            ],
            consejoAccesorios: 'Combine con moño de seda negra.',
          }),
        }),
      },
    };

    const res = await service.consultar({ mensaje: 'Gala nocturna', clienteId: 5 });

    expect(medidaRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { clienteId: 5 } }),
    );
    expect(res.saludo).toBe('Estimado Carlos, un honor asesorarle.');
    expect(res.prendasRecomendadas).toHaveLength(1);
    expect(res.prendasRecomendadas[0].precioFinal).toBe(3600);
    expect(res.totalOutfit).toBe(3600);
  });

  it('debe activar modo respaldo si Gemini devuelve JSON inválido', async () => {
    (service as any).ai = {
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: 'NO-ES-JSON' }),
      },
    };

    const res = await service.consultar({ mensaje: 'Reunión ejecutiva' });

    expect(res.modeloUtilizado).toBe('Modo Respaldo Sastrería');
    expect(res.prendasRecomendadas.length).toBeGreaterThan(0);
  });
});
