import type { Request, Response } from 'express';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { calcularPrecio } from '../../src/catalogo';
import * as db from '../../src/db';
import { crearContexto, type Contexto } from '../../src/graphql/contexto';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import type { Producto } from '../../src/tipos';
import { barista } from './ayudas';
import { ejecutar, ESPRESSO_MEDIANO_COLOMBIA, idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';

// db.query envuelto para leer el SQL de cada consulta: el namespace ESM de db no
// se puede espiar, y con la base en memoria (PGlite) pool.query no se usa.
vi.mock('../../src/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/db')>();
  return { ...original, query: vi.fn(original.query) };
});

const TORTA = 'Porción de torta selva negra';

/** Cada pedido lleva los mismos tres productos: entre pedidos se repiten. */
const PRODUCTOS = [ESPRESSO_MEDIANO_COLOMBIA, MUFFIN, TORTA];

/** Las mesas por las que se reparten los pedidos: con 20 pedidos, cada una tiene más de 5. */
const MESAS = [1, 2, 3];

const REFERENCIA = `
  query ColaDeLaBarra {
    pedidos(limit: 20) {
      id
      mesa { numero }
      items { cantidad producto { nombre precio } }
    }
  }
`;

const PEDIDOS_DE_CADA_MESA = `
  query PedidosDeCadaMesa {
    pedidos(limit: 20) { id mesa { pedidos(limit: 5) { id } } }
  }
`;

interface Referencia {
  pedidos: {
    id: string;
    mesa: { numero: number } | null;
    items: { cantidad: number; producto: { nombre: string; precio: number } }[];
  }[];
}

interface DeCadaMesa {
  pedidos: { id: string; mesa: { pedidos: { id: string }[] } | null }[];
}

interface Consulta {
  sql: string;
  parametros: unknown[];
}

/**
 * Ejecuta la operación y devuelve cuántas consultas SQL hizo, según el contador
 * de db.ts, y el SQL de cada una. Sólo cuenta lo que pasa durante la operación.
 */
async function contandoConsultas<T>(
  operacion: () => Promise<T>
): Promise<{ resultado: T; cantidad: number; consultas: Consulta[] }> {
  const llamadas = vi.mocked(db.query).mock.calls;
  const desde = llamadas.length;
  db.reiniciarContadorConsultas();
  const resultado = await operacion();
  const cantidad = db.obtenerCantidadConsultas();
  const consultas = llamadas.slice(desde).map(([texto, parametros]): Consulta => ({
    sql: texto.replace(/\s+/g, ' ').trim(),
    parametros: parametros ?? [],
  }));
  return { resultado, cantidad, consultas };
}

/** El primer parámetro que es una lista: las claves de una consulta por lote. */
function claves(consulta: Consulta): unknown[] {
  const lista = consulta.parametros.find((p): p is unknown[] => Array.isArray(p));
  return lista ?? [];
}

let siguiente = 0;

/** Crea `cantidad` pedidos de 3 ítems repartidos entre MESAS. Es preparación: no se cuenta. */
async function crearPedidos(cantidad: number): Promise<void> {
  const ids = await Promise.all(PRODUCTOS.map((nombre) => idDeProducto(nombre)));
  for (let i = 0; i < cantidad; i++) {
    const n = siguiente++;
    const resultado = await crearEnMesa({
      mesaId: await idDeMesa(MESAS[n % MESAS.length]),
      items: ids.map((productoId, j) => ({ productoId, cantidad: ((n + j) % 3) + 1 })),
    });
    if (!('pedido' in resultado)) throw new Error('No se pudo crear el pedido de prueba.');
  }
}

function referencia(contexto: Contexto = barista()) {
  return ejecutar<Referencia>(REFERENCIA, {}, contexto);
}

/** Un contexto como el de una petición HTTP real, sin sesión. */
function contextoDePeticion(): Promise<Contexto> {
  return crearContexto({ req: { headers: {} } as Request, res: {} as Response });
}

beforeEach(async () => {
  await resetear();
  await sembrar();
  siguiente = 0;
});

afterAll(async () => {
  await resetear();
  await sembrar();
  await db.pool.end();
});

describe('sin n+1: la consulta de referencia', () => {
  it('CA-1: 20 pedidos con items y mesas se resuelven en 4 consultas como maximo', async () => {
    await crearPedidos(20);

    const { resultado, cantidad, consultas } = await contandoConsultas(() => referencia());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedidos).toHaveLength(20);
    expect(resultado.data?.pedidos.every((p) => p.items.length === 3 && p.mesa !== null)).toBe(true);
    expect(cantidad).toBeGreaterThan(0);
    expect(cantidad).toBeLessThanOrEqual(4);

    // CA-3 en la consulta real: los productos se piden una sola vez y sin ids repetidos.
    const deProductos = consultas.filter((c) => /\bfrom productos\b/i.test(c.sql));
    expect(deProductos).toHaveLength(1);
    const ids = claves(deProductos[0]).map(Number);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort((a, b) => a - b)).toEqual(
      (await Promise.all(PRODUCTOS.map((nombre) => idDeProducto(nombre)))).map(Number).sort((a, b) => a - b)
    );
  });

  it('CA-2: la cantidad de consultas no depende de la cantidad de pedidos', async () => {
    await crearPedidos(5);
    const conCinco = await contandoConsultas(() => referencia());
    expect(conCinco.resultado.data?.pedidos).toHaveLength(5);

    await crearPedidos(15);
    const conVeinte = await contandoConsultas(() => referencia());
    expect(conVeinte.resultado.data?.pedidos).toHaveLength(20);

    expect(conCinco.cantidad).toBeGreaterThan(0);
    expect(conVeinte.cantidad).toBe(conCinco.cantidad);
  });
});

describe('sin n+1: loaders por peticion', () => {
  it('CA-5: los loaders no guardan datos entre peticiones', async () => {
    const primera = await contextoDePeticion();
    const segunda = await contextoDePeticion();
    expect(primera.loaders.productoPorId).toBeDefined();
    expect(primera.loaders.productoPorId).not.toBe(segunda.loaders.productoPorId);

    await crearPedidos(1);
    const antes = await referencia(barista());
    const precioAntes = antes.data?.pedidos[0].items.find((i) => i.producto.nombre === MUFFIN)?.producto.precio;
    expect(precioAntes).toBeTypeOf('number');

    await db.query('UPDATE productos SET precio_base = precio_base + 100 WHERE nombre = $1', [MUFFIN]);
    try {
      const despues = await referencia(barista());
      const precioDespues = despues.data?.pedidos[0].items.find((i) => i.producto.nombre === MUFFIN)?.producto.precio;
      expect(precioDespues).toBe(Number(precioAntes) + 100);
    } finally {
      // sembrar no pisa los cambios a los productos iniciales: se deshace a mano.
      await db.query('UPDATE productos SET precio_base = precio_base - 100 WHERE nombre = $1', [MUFFIN]);
    }
  });
});

describe('sin n+1: pedidos de cada mesa', () => {
  it('CA-6: los pedidos de todas las mesas salen en una sola consulta', async () => {
    await crearPedidos(20);

    const { resultado, consultas } = await contandoConsultas(() =>
      ejecutar<DeCadaMesa>(PEDIDOS_DE_CADA_MESA, {}, barista())
    );

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedidos).toHaveLength(20);

    // Una para la cola y otra para los pedidos de todas las mesas juntas.
    const dePedidos = consultas.filter((c) => /\bfrom pedidos\b/i.test(c.sql));
    expect(dePedidos).toHaveLength(2);

    const mesas = (await Promise.all(MESAS.map((numero) => idDeMesa(numero)))).sort((a, b) => a - b);
    const lote = dePedidos.find((c) => claves(c).length > 0);
    const ids = lote ? claves(lote).map(Number) : [];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort((a, b) => a - b)).toEqual(mesas);

    for (const pedido of resultado.data?.pedidos ?? []) {
      expect(pedido.mesa?.pedidos).toHaveLength(5);
    }
  });
});

describe('sin n+1: la respuesta no cambia', () => {
  it('CA-7: cada pedido conserva sus items, productos, precios y mesa', async () => {
    await crearPedidos(20);

    const { rows: productos } = await db.query<Producto>('SELECT * FROM productos WHERE nombre = ANY($1)', [
      PRODUCTOS,
    ]);
    const precio = new Map(productos.map((p) => [p.nombre, calcularPrecio(p)]));
    const { rows: creados } = await db.query<{ id: number }>('SELECT id FROM pedidos ORDER BY id');

    const esperado = creados.map((pedido, n) => ({
      id: String(pedido.id),
      mesa: { numero: MESAS[n % MESAS.length] },
      items: PRODUCTOS.map((nombre, j) => ({
        cantidad: ((n + j) % 3) + 1,
        producto: { nombre, precio: precio.get(nombre) },
      })),
    }));

    const respuesta = await referencia();

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedidos).toEqual(esperado);
  });
});
