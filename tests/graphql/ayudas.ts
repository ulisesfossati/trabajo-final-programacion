import type { Request, Response } from 'express';

import type { Contexto } from '../../src/graphql/contexto';
import { crearLoaders } from '../../src/graphql/loaders';
import type { Rol, UsuarioSesion } from '../../src/tipos';

/**
 * Contextos para los tests de resolvers con `servidor.executeOperation`.
 * Los ids son los de los usuarios iniciales en una base recién creada.
 */
const USUARIOS: Record<Rol, UsuarioSesion> = {
  admin: { id: 1, username: 'admin', rol: 'admin', nombre: 'Administración' },
  barista: { id: 3, username: 'barista', rol: 'barista', nombre: 'Barista' },
  mozo: { id: 4, username: 'mozo', rol: 'mozo', nombre: 'Mozo de sala' },
  cliente: { id: 5, username: 'cliente', rol: 'cliente', nombre: 'Cliente' },
};

/** Un contexto nuevo en cada llamada: los loaders no se comparten entre operaciones. */
export function contextoDe(rol: Rol | null): Contexto {
  return {
    usuario: rol ? USUARIOS[rol] : null,
    loaders: crearLoaders(),
    req: { headers: {} } as Request,
    res: {} as Response,
  };
}

export const anonimo = (): Contexto => contextoDe(null);
export const cliente = (): Contexto => contextoDe('cliente');
export const barista = (): Contexto => contextoDe('barista');
export const admin = (): Contexto => contextoDe('admin');
