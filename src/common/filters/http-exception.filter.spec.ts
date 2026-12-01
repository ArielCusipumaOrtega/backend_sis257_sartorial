import { ArgumentsHost, BadRequestException, HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => ({ status: mockStatus }),
        getRequest: () => ({ url: '/api/v1/productos', method: 'POST' }),
      }),
    } as unknown as ArgumentsHost;
  });

  it('debe traducir mensajes de HttpException estándar', () => {
    filter.catch(new UnauthorizedException('Unauthorized'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.UNAUTHORIZED,
        error: 'No autorizado',
        message: 'No autorizado. Debe iniciar sesión para continuar.',
        path: '/api/v1/productos',
        method: 'POST',
      }),
    );
  });

  it('debe formatear y traducir arreglos de errores de validación', () => {
    const exception = new BadRequestException([
      'correo must be an email',
      'nombre should not be empty',
      'precio must not be less than 0',
    ]);

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.BAD_REQUEST,
        errors: [
          'El campo "correo" debe ser un correo electrónico válido.',
          'El campo "nombre" es obligatorio.',
          'El campo "precio" no puede ser menor que 0.',
        ],
      }),
    );
  });

  it('debe manejar HttpException con respuesta tipo string', () => {
    filter.catch(new HttpException('Not Found', HttpStatus.NOT_FOUND), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'El recurso solicitado no fue encontrado.',
      }),
    );
  });

  it('debe mapear QueryFailedError código 23505 a 409 Conflict', () => {
    const pgError = new QueryFailedError('INSERT INTO productos', [], new Error('duplicate'));
    (pgError as any).code = '23505';

    filter.catch(pgError, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.CONFLICT,
        error: 'Conflicto de datos',
      }),
    );
  });

  it('debe mapear QueryFailedError código 23503 a 400 Bad Request', () => {
    const pgError = new QueryFailedError('DELETE FROM categorias', [], new Error('fk'));
    (pgError as any).code = '23503';

    filter.catch(pgError, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Relación de datos activa',
      }),
    );
  });

  it('debe mapear MulterError LIMIT_FILE_SIZE a 400 Bad Request', () => {
    const multerError = { name: 'MulterError', code: 'LIMIT_FILE_SIZE' };

    filter.catch(multerError, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Error al subir archivo',
        message: 'El archivo supera el tamaño máximo permitido de 2 MB.',
      }),
    );
  });

  it('debe manejar errores genéricos inesperados como 500', () => {
    filter.catch(new Error('Falla inesperada'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Falla inesperada',
      }),
    );
  });
});
