import express, { type NextFunction, type Request, type Response } from 'express';

import { errorDeEntrada } from './errores';

/**
 * Controles sobre la petición HTTP a /graphql, que corren antes que el motor de GraphQL.
 */

/**
 * Falla 29: un arreglo en el cuerpo es un lote de operaciones. Se rechaza
 * entero, sin recorrerlo, para que los límites contados por petición
 * signifiquen algo. Un arreglo de una sola operación también: el cuerpo tiene
 * que ser un objeto.
 */
export function unaSolaOperacion(req: Request, res: Response, next: NextFunction): void {
  if (Array.isArray(req.body)) {
    res.status(400).json({ errors: [errorDeEntrada('Se acepta una sola operación por petición.').toJSON()] });
    return;
  }
  next();
}

/**
 * Falla 32: /graphql tiene su propio parser, con un tope muy por debajo del
 * 1 MB general. express.json deja de leer apenas se pasa, así que un documento
 * gigante nunca llega al analizador de GraphQL. Cuenta el cuerpo entero,
 * variables incluidas, y ya descomprimido.
 */
export const TAMANO_MAXIMO = '100kb';
export const cuerpoJson = express.json({ limit: TAMANO_MAXIMO });

/** Convierte los errores de lectura del cuerpo de /graphql al formato de GraphQL, con mensajes fijos. */
export function erroresDelCuerpo(err: unknown, req: Request, res: Response, next: NextFunction): void {
  const tipo = typeof err === 'object' && err !== null && 'type' in err ? err.type : undefined;
  if (tipo === 'entity.too.large') {
    res.status(413).json({ errors: [errorDeEntrada('La petición supera el tamaño máximo permitido (100 KB).').toJSON()] });
    return;
  }
  if (tipo === 'entity.parse.failed') {
    // El mensaje del analizador de JSON cita el cuerpo: no se devuelve.
    res.status(400).json({ errors: [errorDeEntrada('El cuerpo de la petición no es un JSON válido.').toJSON()] });
    return;
  }
  next(err);
}
