import type { QueryResult, QueryResultRow } from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CATALOGO } from '../../src/catalogo';
import * as db from '../../src/db';
import { crearLoaders } from '../../src/graphql/loaders';
import type { Mesa, Pedido, PedidoItem, Producto } from '../../src/tipos';

// Base simulada: se controla qué filas devuelve y en qué orden.
vi.mock('../../src/db', () => ({ query: vi.fn(), pool: {} }));

function filas<T extends QueryResultRow>(rows: T[]): QueryResult<T> {
  return { rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] };
}

function producto(id: number): Producto {
  return { ...CATALOGO[id - 1], id, activo: true };
}

function mesa(id: number): Mesa {
  return { id, numero: id };
}

function item(id: number, pedidoId: number): PedidoItem {
  return {
    id,
    pedido_id: pedidoId,
    producto_id: 1,
    cantidad: 1,
    precio_unitario: '2500.00',
    producto_nombre: CATALOGO[0].nombre,
  };
}

function pedido(id: number, mesaId: number): Pedido {
  return {
    id,
    mesa: null,
    mesa_id: mesaId,
    cliente: null,
    estado: 'abierto',
    total: '2500.00',
    creado_en: new Date('2026-12-17T12:00:00Z'),
  };
}

/** Los parámetros que son listas en cada consulta que recibió la base: las claves del lote. */
function clavesPedidas(): unknown[][] {
  return vi.mocked(db.query).mock.calls.flatMap(([, parametros]) =>
    (parametros ?? []).filter((p): p is unknown[] => Array.isArray(p))
  );
}

beforeEach(() => {
  vi.mocked(db.query).mockReset();
});

describe('loaders', () => {
  it('CA-3: cada producto se pide una sola vez', async () => {
    vi.mocked(db.query).mockResolvedValue(filas([producto(1), producto(2), producto(3)]));
    const { productoPorId } = crearLoaders();

    const pedidos = [1, 2, 1, 3, 2, 1];
    const resultado = await Promise.all(pedidos.map((id) => productoPorId.load(id)));

    expect(resultado.map((p) => p?.id)).toEqual(pedidos);
    expect(db.query).toHaveBeenCalledTimes(1);
    const [ids] = clavesPedidas();
    expect(ids).toHaveLength(3);
    expect([...ids].map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });

  it('CA-4: cada clave recibe lo suyo aunque la base responda en otro orden', async () => {
    const loaders = crearLoaders();

    vi.mocked(db.query).mockResolvedValue(filas([producto(1), producto(2), producto(3)]));
    const productos = await Promise.all([3, 1, 2].map((id) => loaders.productoPorId.load(id)));
    expect(productos.map((p) => p?.id)).toEqual([3, 1, 2]);

    vi.mocked(db.query).mockResolvedValue(filas([mesa(5), mesa(7)]));
    const mesas = await Promise.all([7, 5].map((id) => loaders.mesaPorId.load(id)));
    expect(mesas.map((m) => m?.numero)).toEqual([7, 5]);

    vi.mocked(db.query).mockResolvedValue(filas([item(1, 10), item(2, 20), item(3, 10), item(4, 20)]));
    const items = await Promise.all([20, 10].map((id) => loaders.itemsPorPedido.load(id)));
    expect(items.map((lista) => lista.map((i) => i.id))).toEqual([
      [2, 4],
      [1, 3],
    ]);

    vi.mocked(db.query).mockResolvedValue(filas([pedido(9, 1), pedido(8, 2), pedido(7, 1)]));
    const deMesas = await Promise.all(
      [2, 1].map((mesaId) => loaders.pedidosDeMesa.load({ mesaId, estado: null }))
    );
    expect(deMesas.map((lista) => lista.map((p) => p.id))).toEqual([[8], [9, 7]]);
  });

  it('CA-4: una clave sin fila recibe null o una lista vacia', async () => {
    const loaders = crearLoaders();

    vi.mocked(db.query).mockResolvedValue(filas([producto(1)]));
    const productos = await Promise.all([1, 99].map((id) => loaders.productoPorId.load(id)));
    expect(productos.map((p) => p?.id ?? null)).toEqual([1, null]);

    vi.mocked(db.query).mockResolvedValue(filas([mesa(5)]));
    const mesas = await Promise.all([99, 5].map((id) => loaders.mesaPorId.load(id)));
    expect(mesas.map((m) => m?.id ?? null)).toEqual([null, 5]);

    vi.mocked(db.query).mockResolvedValue(filas([item(1, 10)]));
    const items = await Promise.all([10, 99].map((id) => loaders.itemsPorPedido.load(id)));
    expect(items.map((lista) => lista.length)).toEqual([1, 0]);

    vi.mocked(db.query).mockResolvedValue(filas([pedido(9, 1)]));
    const deMesas = await Promise.all(
      [99, 1].map((mesaId) => loaders.pedidosDeMesa.load({ mesaId, estado: null }))
    );
    expect(deMesas.map((lista) => lista.length)).toEqual([0, 1]);
  });
});
