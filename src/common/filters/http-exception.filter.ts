import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

const ERROR_POR_ESTADO: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Solicitud incorrecta',
  [HttpStatus.UNAUTHORIZED]: 'No autorizado',
  [HttpStatus.FORBIDDEN]: 'Acceso denegado',
  [HttpStatus.NOT_FOUND]: 'No encontrado',
  [HttpStatus.CONFLICT]: 'Conflicto de datos',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Datos no procesables',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Demasiadas solicitudes',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Error interno en el servidor',
};

const traducirMensaje = (msg: string, status: number): string => {
  const limpio = (msg || '').trim();
  if (!limpio) {
    return ERROR_POR_ESTADO[status] || 'Error inesperado en el servidor.';
  }

  const exactos: Record<string, string> = {
    Unauthorized: 'No autorizado. Debe iniciar sesión para continuar.',
    'Forbidden resource': 'No tiene permisos para acceder a este recurso.',
    Forbidden: 'No tiene permisos para realizar esta acción.',
    'Bad Request': 'Solicitud inválida. Verifique los datos enviados.',
    'Not Found': 'El recurso solicitado no fue encontrado.',
    'Internal server error': 'Error interno en el servidor. Intente nuevamente más tarde.',
    'Internal Server Error': 'Error interno en el servidor. Intente nuevamente más tarde.',
    Conflict: 'Ya existe un registro con los mismos datos.',
    'Payload Too Large': 'Los datos enviados exceden el tamaño máximo permitido.',
  };

  if (exactos[limpio]) {
    return exactos[limpio];
  }

  if (/^Cannot (GET|POST|PATCH|PUT|DELETE) /i.test(limpio)) {
    return 'La ruta solicitada no existe en el servidor.';
  }

  if (/^Unexpected token|is not valid JSON/i.test(limpio)) {
    return 'El formato de los datos enviados no es válido.';
  }

  // Traducción de respaldo para mensajes genéricos de class-validator
  const matchNotEmpty = limpio.match(/^(.+?) should not be empty$/i);
  if (matchNotEmpty) {
    return `El campo "${matchNotEmpty[1]}" es obligatorio.`;
  }

  const matchShouldNotExist = limpio.match(/^property (.+?) should not exist$/i);
  if (matchShouldNotExist) {
    return `El campo "${matchShouldNotExist[1]}" no está permitido.`;
  }

  const matchEmail = limpio.match(/^(.+?) must be an email$/i);
  if (matchEmail) {
    return `El campo "${matchEmail[1]}" debe ser un correo electrónico válido.`;
  }

  const matchNumber = limpio.match(/^(.+?) must be a number/i);
  if (matchNumber) {
    return `El campo "${matchNumber[1]}" debe ser un número válido.`;
  }

  const matchInt = limpio.match(/^(.+?) must be an integer/i);
  if (matchInt) {
    return `El campo "${matchInt[1]}" debe ser un número entero.`;
  }

  const matchString = limpio.match(/^(.+?) must be a string$/i);
  if (matchString) {
    return `El campo "${matchString[1]}" debe ser un texto válido.`;
  }

  const matchBoolean = limpio.match(/^(.+?) must be a boolean/i);
  if (matchBoolean) {
    return `El campo "${matchBoolean[1]}" debe ser un valor verdadero o falso.`;
  }

  const matchArray = limpio.match(/^(.+?) must be an array$/i);
  if (matchArray) {
    return `El campo "${matchArray[1]}" debe ser una lista válida.`;
  }

  const matchDate = limpio.match(/^(.+?) must be a valid ISO 8601 date string$/i);
  if (matchDate) {
    return `El campo "${matchDate[1]}" debe tener un formato de fecha válido.`;
  }

  const matchMinLen = limpio.match(/^(.+?) must be longer than or equal to (\d+) characters$/i);
  if (matchMinLen) {
    return `El campo "${matchMinLen[1]}" debe tener al menos ${matchMinLen[2]} caracteres.`;
  }

  const matchMaxLen = limpio.match(/^(.+?) must be shorter than or equal to (\d+) characters$/i);
  if (matchMaxLen) {
    return `El campo "${matchMaxLen[1]}" no puede superar los ${matchMaxLen[2]} caracteres.`;
  }

  const matchMin = limpio.match(/^(.+?) must not be less than ([\d.-]+)$/i);
  if (matchMin) {
    return `El campo "${matchMin[1]}" no puede ser menor que ${matchMin[2]}.`;
  }

  const matchMax = limpio.match(/^(.+?) must not be greater than ([\d.-]+)$/i);
  if (matchMax) {
    return `El campo "${matchMax[1]}" no puede ser mayor que ${matchMax[2]}.`;
  }

  return limpio;
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Error interno en el servidor.';
    let error = 'Error interno en el servidor';
    let validationErrors: string[] | undefined = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      error = ERROR_POR_ESTADO[status] || 'Error en la solicitud';

      if (typeof res === 'string') {
        message = traducirMensaje(res, status);
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, any>;

        if (Array.isArray(resObj.message)) {
          validationErrors = resObj.message.map((m: unknown) =>
            traducirMensaje(String(m), status),
          );
          message = validationErrors.join('; ');
        } else {
          message = traducirMensaje(String(resObj.message || exception.message), status);
        }
      }
    } else if (exception instanceof QueryFailedError) {
      // Manejo específico de errores de base de datos PostgreSQL
      const pgError = exception as any;
      const code = pgError.code;

      switch (code) {
        case '23505': // unique_violation
          status = HttpStatus.CONFLICT;
          error = 'Conflicto de datos';
          message =
            'Violación de unicidad: Ya existe un registro con estos datos clave (código SKU, CI/NIT o correo duplicado).';
          break;
        case '23503': // foreign_key_violation
          status = HttpStatus.BAD_REQUEST;
          error = 'Relación de datos activa';
          message =
            'No se puede completar la operación debido a que el registro está relacionado con otras entidades activas.';
          break;
        case '22P02': // invalid_text_representation
          status = HttpStatus.BAD_REQUEST;
          error = 'Solicitud incorrecta';
          message = 'Formato de parámetro o identificador no válido para la base de datos.';
          break;
        default:
          status = HttpStatus.BAD_REQUEST;
          error = 'Error de base de datos';
          message = 'Error al procesar la operación en la base de datos.';
      }
    } else if ((exception as any)?.name === 'MulterError') {
      const multerError = exception as any;
      status = HttpStatus.BAD_REQUEST;
      error = 'Error al subir archivo';

      switch (multerError.code) {
        case 'LIMIT_FILE_SIZE':
          message = 'El archivo supera el tamaño máximo permitido de 2 MB.';
          break;
        case 'LIMIT_UNEXPECTED_FILE':
          message =
            'Campo de archivo inesperado. El formulario debe enviar el archivo bajo el campo "file".';
          break;
        default:
          message = 'Error al procesar la subida del archivo.';
      }
    } else if (exception instanceof Error) {
      message = traducirMensaje(exception.message, status);
      this.logger.error(`Error no controlado: ${exception.message}`, exception.stack);
    }

    const errorPayload = {
      success: false,
      statusCode: status,
      error,
      message,
      ...(validationErrors ? { errors: validationErrors } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    };

    this.logger.warn(
      `[${request.method}] ${request.url} - Status ${status} - Error: ${JSON.stringify(message)}`,
    );

    response.status(status).json(errorPayload);
  }
}
