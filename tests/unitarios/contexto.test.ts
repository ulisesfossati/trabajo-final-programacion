import type { IncomingHttpHeaders } from 'node:http';
import type { Request, Response } from 'express';
import { afterEach, describe, expect, it } from 'vitest';

import { crearContexto } from '../../src/graphql/contexto';
import { sesiones } from '../../src/middleware/sesion';
import type { UsuarioSesion } from '../../src/tipos';

function peticion(cookie?: string): Request {
  const headers: IncomingHttpHeaders = cookie ? { cookie } : {};
  return { headers } as Request;
}

const respuesta = {} as Response;

afterEach(() => {
  sesiones.clear();
});

describe('crearContexto', () => {
  it('CA-3: sin cookie el usuario es null', async () => {
    const contexto = await crearContexto({ req: peticion(), res: respuesta });
    expect(contexto.usuario).toBeNull();
    expect(contexto.loaders).toBeDefined();
  });

  it('CA-3: con la cookie de una sesion que no existe el usuario es null', async () => {
    const contexto = await crearContexto({ req: peticion('sid=no-existe'), res: respuesta });
    expect(contexto.usuario).toBeNull();
    expect(contexto.loaders).toBeDefined();
  });

  it('CA-4: con una sesion vigente trae el usuario', async () => {
    const usuario: UsuarioSesion = { id: 7, username: 'barista', rol: 'barista', nombre: 'Barista' };
    sesiones.set('sesion-de-prueba', { usuario, creadaEn: Date.now(), expiraEn: Date.now() + 60_000 });

    const contexto = await crearContexto({ req: peticion('sid=sesion-de-prueba'), res: respuesta });

    expect(contexto.usuario).toMatchObject({ id: 7, username: 'barista', rol: 'barista' });
  });
});
