import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  let interceptor: TransformInterceptor<any>;
  let context: ExecutionContext;

  beforeEach(() => {
    interceptor = new TransformInterceptor();
    context = {
      switchToHttp: () => ({
        getResponse: () => ({ statusCode: 200 }),
      }),
    } as unknown as ExecutionContext;
  });

  it('debe envolver respuestas JSON normales en StandardApiResponse', async () => {
    const next: CallHandler = { handle: () => of({ id: 1, nombre: 'Traje' }) };

    const result: any = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toMatchObject({
      success: true,
      statusCode: 200,
      data: { id: 1, nombre: 'Traje' },
    });
    expect(typeof result.timestamp).toBe('string');
  });

  it('debe dejar intactos los Buffers binarios', async () => {
    const buf = Buffer.from('contenido-pdf');
    const next: CallHandler = { handle: () => of(buf) };

    const result = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toBe(buf);
  });

  it('debe respetar respuestas que ya incluyen la propiedad success', async () => {
    const payload = { success: true, total: 10 };
    const next: CallHandler = { handle: () => of(payload) };

    const result = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toBe(payload);
  });
});
