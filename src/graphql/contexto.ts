import type { Request, Response } from 'express';

import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';
import { crearLoaders, type Loaders } from './loaders';

export interface Contexto {
  usuario: UsuarioSesion | null;
  loaders: Loaders;
  req: Request;
  res: Response;
}

/** Lee el usuario de la misma sesión y cookie del TP4. */
export async function crearContexto({ req, res }: { req: Request; res: Response }): Promise<Contexto> {
  return {
    usuario: obtenerSesion(req)?.usuario ?? null,
    loaders: crearLoaders(),
    req,
    res,
  };
}
