import type { NextFunction, Request, Response } from 'express';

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
