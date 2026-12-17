import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CATALOGO } from '../../src/catalogo';
import * as db from '../../src/db';
import { crearServidor } from '../../src/graphql/servidor';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { sesiones } from '../../src/middleware/sesion';

// Base simulada: estos tests no pueden borrar los datos de la base de desarrollo.
vi.mock('../../src/db', () => ({
  query: vi.fn(async () => ({ rows: [], rowCount: 0 })),
  pool: {},
}));

const servidor = crearServidor('test');

beforeAll(async () => {
  await servidor.start();
});

afterAll(async () => {
  await servidor.stop();
});

beforeEach(() => {
  vi.mocked(db.query).mockClear();
});

/** Las consultas que recibió la base simulada, con el SQL en una sola línea. */
function consultas(): { sql: string; parametros: unknown[] }[] {
  return vi.mocked(db.query).mock.calls.map(([sql, parametros]) => ({
    sql: sql.replace(/\s+/g, ' ').trim(),
    parametros: parametros ?? [],
  }));
}

async function ejecutar(mutacion: string): Promise<unknown> {
  const respuesta = await servidor.executeOperation({ query: `mutation { ${mutacion} }` });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  expect(respuesta.body.singleResult.errors).toBeUndefined();
  return respuesta.body.singleResult.data?.[mutacion];
}

describe('resetear', () => {
  it('CA-16: resetear borra pedidos, reseñas y cierra las sesiones', async () => {
    const usuario = { id: 1, username: 'admin', rol: 'admin' as const, nombre: 'Administración' };
    sesiones.set('una-sesion', { usuario, creadaEn: Date.now(), expiraEn: Date.now() + 60_000 });

    expect(await ejecutar('resetear')).toBe(true);

    const sqls = consultas().map((c) => c.sql);
    // Los ítems se van con el pedido: pedido_items tiene ON DELETE CASCADE.
    expect(sqls).toContainEqual(expect.stringMatching(/^DELETE FROM pedidos\b/i));
    expect(sqls).toContainEqual(expect.stringMatching(/^DELETE FROM comentarios\b/i));
    expect(sesiones.size).toBe(0);
  });

  it('CA-16: resetear no borra el catalogo ni los usuarios iniciales', async () => {
    await ejecutar('resetear');

    const productos = consultas().filter((c) => /^DELETE FROM productos\b/i.test(c.sql));
    const usuarios = consultas().filter((c) => /^DELETE FROM usuarios\b/i.test(c.sql));

    expect(productos).toHaveLength(1);
    expect(productos[0].sql).toMatch(/\bWHERE\b/i);
    expect(productos[0].parametros).toEqual([CATALOGO.map((p) => p.nombre)]);

    expect(usuarios).toHaveLength(1);
    expect(usuarios[0].sql).toMatch(/\bWHERE\b/i);
    expect(usuarios[0].parametros).toEqual([USUARIOS_INICIALES.map((u) => u.username)]);
  });
});

describe('sembrar', () => {
  it(
    'CA-17: sembrar carga catalogo, mesas y usuarios',
    async () => {
      expect(await ejecutar('sembrar')).toBe(true);

      const inserts = consultas().filter((c) => /^INSERT INTO\b/i.test(c.sql));
      const enTabla = (tabla: string) => inserts.filter((c) => new RegExp('^INSERT INTO ' + tabla + '\\b', 'i').test(c.sql));

      expect(enTabla('mesas')).toHaveLength(1);
      expect(enTabla('mesas')[0].parametros).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]);

      expect(enTabla('productos').map((c) => c.parametros[0])).toEqual(CATALOGO.map((p) => p.nombre));
      expect(enTabla('usuarios').map((c) => c.parametros[0])).toEqual(USUARIOS_INICIALES.map((u) => u.username));
    },
    // bcrypt es lento a propósito: se hashean las cinco claves iniciales.
    30_000
  );
});
