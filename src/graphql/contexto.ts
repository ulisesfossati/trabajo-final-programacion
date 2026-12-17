import type { Request, Response } from 'express';

import type { UsuarioSesion } from '../tipos';
import type { Loaders } from './loaders';

export interface Contexto {
  usuario: UsuarioSesion | null;
  loaders: Loaders;
  req: Request;
  res: Response;
}
