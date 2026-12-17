import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sembrar } from '../../src/services/entorno-test.service';
import { barista } from './ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';

/**
 * Los tests de pedidos del TP4 (tests/pedidos.test.ts), por POST /graphql.
 * Los originales siguen probando la ruta REST hasta que se borre.
 */

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id estado total mesa { numero } items { cantidad } }
  }
`;

const SEGUIR_PEDIDO = `
  query SeguirPedido($id: ID!) {
    pedido(id: $id) { id total items { cantidad producto { nombre } } }
  }
`;

interface Pedido {
  id: string;
  estado?: string;
  total: number;
  mesa?: { numero: number } | null;
  items: { cantidad: number; producto?: { nombre: string } }[];
}

function graphql(query: string, variables: Record<string, unknown>) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send({ query, variables });
}

async function crear(mesa: number | null, items: { nombre: string; cantidad: number }[]): Promise<Pedido> {
  const input = {
    mesaId: mesa === null ? null : await idDeMesa(mesa),
    items: await Promise.all(items.map(async (item) => ({ productoId: await idDeProducto(item.nombre), cantidad: item.cantidad }))),
  };
  const res = await graphql(CREAR_PEDIDO, { input });
  expect(res.status).toBe(200);
  expect(res.body.errors).toBeUndefined();
  return res.body.data.crearPedido;
}

beforeAll(async () => {
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

describe('Pedidos del TP4 por GraphQL', () => {
  it('crearPedido calcula el total del pedido', async () => {
    const pedido = await crear(3, [
      { nombre: 'Espresso Pocillo Colombia', cantidad: 2 }, // $5740
      { nombre: MUFFIN, cantidad: 1 }, // $2500
    ]);

    expect(pedido.mesa?.numero).toBe(3);
    expect(pedido.estado).toBe('PENDIENTE');
    // 5740 x 2 + 2500 x 1 = 13980
    expect(pedido.total).toBe(13980);
    expect(pedido.items).toHaveLength(2);
  });

  it('el total es la suma de calcularPrecio() por cantidad', async () => {
    const pedido = await crear(1, [{ nombre: 'Filtrado Taza grande Brasil', cantidad: 3 }]); // $6700
    expect(pedido.total).toBe(6700 * 3);
  });

  it('pedido(id) devuelve el pedido con sus items', async () => {
    const creado = await crear(7, [{ nombre: 'Espresso Taza grande Etiopía', cantidad: 1 }]); // $11140

    const res = await graphql(SEGUIR_PEDIDO, { id: creado.id });

    expect(res.status).toBe(200);
    const pedido: Pedido = res.body.data.pedido;
    expect(pedido.items).toEqual([{ cantidad: 1, producto: { nombre: 'Espresso Taza grande Etiopía' } }]);
    expect(pedido.total).toBe(11140);
  });

  // En el TP4 cualquiera listaba y cambiaba pedidos; ahora es del personal (specs/006).
  it('el personal lista los pedidos de todas las mesas', async () => {
    await crear(2, [{ nombre: MUFFIN, cantidad: 1 }]);
    await crear(6, [{ nombre: MUFFIN, cantidad: 1 }]);

    const respuesta = await ejecutar<{ pedidos: { id: string }[] }>(
      'query Pedidos { pedidos(limit: 50) { id } }',
      {},
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedidos.length).toBeGreaterThanOrEqual(2);
  });

  it('el estado de un pedido se puede actualizar', async () => {
    const creado = await crear(2, [{ nombre: 'Espresso Pocillo Colombia', cantidad: 1 }]);

    const respuesta = await ejecutar<{ cambiarEstadoPedido: { estado: string } }>(
      'mutation CambiarEstado($id: ID!) { cambiarEstadoPedido(id: $id, estado: EN_PREPARACION) { estado } }',
      { id: creado.id },
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.cambiarEstadoPedido.estado).toBe('EN_PREPARACION');
  });
});
