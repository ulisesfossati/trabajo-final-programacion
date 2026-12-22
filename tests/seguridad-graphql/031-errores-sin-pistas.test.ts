import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidor } from '../../src/graphql/servidor';
import * as catalogo from '../../src/services/catalogo.service';
import { sembrar } from '../../src/services/entorno-test.service';
import { anonimo, admin } from '../graphql/ayudas';

const produccion = crearServidor('production');

async function correr(query: string, contexto = anonimo()) {
  const r = await produccion.executeOperation({ query }, { contextValue: contexto });
  if (r.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  return r.body.singleResult;
}

beforeAll(async () => {
  await sembrar();
}, 60_000);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await db.cerrar();
});

describe('#31: errores sin pistas (por el servidor)', () => {
  it('CA-4: en producción un campo mal escrito no sugiere nada', async () => {
    const res = await correr('mutation { cambiarRo(usuarioId: "1", rol: ADMIN) { id } }', admin());
    expect(res.errors?.[0].extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(JSON.stringify(res.errors)).not.toMatch(/Did you mean|cambiarRol/);
  });

  it('CA-3: la respuesta no trae stacktrace', async () => {
    const res = await correr('{ productoInexistenteXyz }');
    expect(JSON.stringify(res.errors)).not.toContain('stacktrace');
  });

  it('CA-5: un fallo de SQL en un resolver no llega al cliente', async () => {
    vi.spyOn(catalogo, 'listar').mockRejectedValue(new Error('relation "productos" does not exist: SELECT * FROM productos'));
    const res = await correr('{ productos { id } }');
    expect(res.errors?.[0].extensions?.code).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(res)).not.toMatch(/SELECT|productos" does|stacktrace/);
  });
});
