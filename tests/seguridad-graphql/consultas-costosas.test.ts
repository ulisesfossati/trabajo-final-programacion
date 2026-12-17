import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import * as pedidos from '../../src/services/pedidos.service';
import { sembrar } from '../../src/services/entorno-test.service';
import { anonimo, barista } from '../graphql/ayudas';
import { codigoDe, ejecutar, idDeMesa, idDeProducto, MUFFIN } from '../graphql/ayudas-pedidos';
import { COLA_DE_LA_BARRA, MENU_DEL_SITIO } from './consultas-del-sitio';

/** Falla 28: consultas costosas (specs/028-consultas-costosas). */

const MENSAJE_COSTO = 'La consulta es demasiado costosa. Pedí menos campos o listas más chicas.';
const MENSAJE_LIMITE = 'El límite de una lista debe estar entre 1 y 50.';

// 1 + 50 × (items 61 + mesa 52) = 5651
const DEMASIADO_CARA = `
  query Cara {
    pedidos(limit: 50) {
      items { producto { nombre precio } }
      mesa { pedidos(limit: 50) { id } }
    }
  }
`;

// 1 + 50 × (1 + 1 + 20 × 3) = 3151
const CERCA_DEL_TOPE = `
  query CercaDelTope {
    pedidos(limit: 50) { id items { cantidad producto { nombre } } }
  }
`;

beforeAll(async () => {
  await sembrar();
  const muffin = await idDeProducto(MUFFIN);
  for (const mesa of [4, 5]) {
    await pedidos.crearEnMesa({ mesaId: await idDeMesa(mesa), items: [{ productoId: muffin, cantidad: 1 }] });
  }
});

afterAll(async () => {
  vi.restoreAllMocks();
  await db.pool.end();
});

describe('Falla 28: costo de la consulta', () => {
  it('CA-2: una consulta que pasa el tope da TOO_MANY_REQUESTS', async () => {
    const respuesta = await ejecutar(DEMASIADO_CARA, {}, barista());

    expect(respuesta.errors).toHaveLength(1);
    expect(codigoDe(respuesta)).toBe('TOO_MANY_REQUESTS');
    expect(respuesta.errors?.[0].message).toBe(MENSAJE_COSTO);
    expect(respuesta.data).toBeUndefined();
    expect(respuesta.status).toBe(400);
  });

  it('CA-3: no corre ningun resolver', async () => {
    const listarCola = vi.spyOn(pedidos, 'listarCola');

    await ejecutar(DEMASIADO_CARA, {}, barista());

    expect(listarCola).not.toHaveBeenCalled();
    listarCola.mockRestore();
  });

  it('CA-4: limit 500 se rechaza en la consulta y en las variables', async () => {
    const listarCola = vi.spyOn(pedidos, 'listarCola');

    const enLaConsulta = await ejecutar('query Cola { pedidos(limit: 500) { id } }', {}, barista());
    const enLasVariables = await ejecutar(
      'query Cola($n: Int) { pedidos(limit: $n) { id } }',
      { n: 500 },
      barista()
    );
    // Vale para cualquier lista, aunque su resolver no lo valide.
    const otraLista = await ejecutar('query Menu { productos(limit: 500) { id } }', {}, anonimo());

    for (const respuesta of [enLaConsulta, enLasVariables, otraLista]) {
      expect(codigoDe(respuesta)).toBe('BAD_USER_INPUT');
      expect(respuesta.errors?.[0].message).toBe(MENSAJE_LIMITE);
      expect(respuesta.data).toBeUndefined();
      expect(respuesta.status).toBe(400);
    }
    expect(listarCola).not.toHaveBeenCalled();
    listarCola.mockRestore();
  });

  it('CA-5: limit 0 o negativo se rechaza', async () => {
    for (const limite of [0, -1]) {
      const respuesta = await ejecutar(`query Cola { pedidos(limit: ${limite}) { id } }`, {}, barista());
      expect(codigoDe(respuesta)).toBe('BAD_USER_INPUT');
      expect(respuesta.errors?.[0].message).toBe(MENSAJE_LIMITE);
    }
  });

  it('CA-8: la barra y el menu pasan el tope', async () => {
    const barra = await ejecutar<{ pendientes: unknown[]; enPreparacion: unknown[] }>(COLA_DE_LA_BARRA, {}, barista());
    expect(barra.errors).toBeUndefined();
    expect(barra.data?.pendientes.length).toBeGreaterThan(0);

    const menu = await ejecutar(MENU_DEL_SITIO, { filtro: null }, anonimo());
    const codigos = (menu.errors ?? []).map((error) => error.extensions?.code);
    expect(codigos).not.toContain('TOO_MANY_REQUESTS');
    expect(codigos).not.toContain('BAD_USER_INPUT');
    expect(codigos).not.toContain('GRAPHQL_VALIDATION_FAILED');
  });

  it('CA-9: una consulta cerca del tope se ejecuta', async () => {
    const respuesta = await ejecutar<{ pedidos: unknown[] }>(CERCA_DEL_TOPE, {}, barista());
    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedidos.length).toBeGreaterThan(0);
  });
});
