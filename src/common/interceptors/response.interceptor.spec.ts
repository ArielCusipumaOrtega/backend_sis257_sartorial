import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor';

describe('ResponseInterceptor', () => {
  let interceptor: ResponseInterceptor;

  beforeEach(() => {
    interceptor = new ResponseInterceptor();
  });

  it('debe inyectar encabezados X-Response-Time y X-Powered-By cuando headersSent es false', async () => {
    const setHeader = jest.fn();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/api/v1/productos' }),
        getResponse: () => ({ headersSent: false, statusCode: 200, setHeader }),
      }),
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of({ ok: true }) };

    const result = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual({ ok: true });
    expect(setHeader).toHaveBeenCalledWith('X-Response-Time', expect.stringMatching(/^\d+ms$/));
    expect(setHeader).toHaveBeenCalledWith('X-Powered-By', 'Sartorial Prestige Engine');
  });

  it('no debe intentar establecer encabezados si headersSent es true', async () => {
    const setHeader = jest.fn();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', url: '/api/v1/documentos/ticket/1' }),
        getResponse: () => ({ headersSent: true, statusCode: 200, setHeader }),
      }),
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of(Buffer.from('pdf')) };

    await lastValueFrom(interceptor.intercept(context, next));

    expect(setHeader).not.toHaveBeenCalled();
  });
});
