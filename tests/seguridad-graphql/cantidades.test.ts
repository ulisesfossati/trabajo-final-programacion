import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sembrar } from '../../src/services/entorno-test.service';
import { contarPedidos, idDeProducto, MUFFIN } from '../graphql/ayudas-pedidos';

/** Falla 9 del TP4 (validación de entrada débil), migrada a POST /graphql. */

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id total }
  }
`;

let muffin: string;

function crearCon(cantidad: unknown) {
  return request(app)
    .post('/graphql')
    .set('Content-Type', 'application/json')
    .send({ query: CREAR_PEDIDO, variables: { input: { items: [{ productoId: muffin, cantidad }] } } });
}

beforeAll(async () => {
  await sembrar();
  muffin = await idDeProducto(MUFFIN);
});

afterAll(async () => {
  await db.pool.end();
});

describe('Falla 9: cantidades del pedido', () => {
  it('no se aceptan cantidades negativas', async () => {
    const antes = await contarPedidos();
    const res = await crearCon(-5);

    expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(res.body.data?.crearPedido ?? null).toBeNull();
    expect(await contarPedidos()).toBe(antes);

    const { rows } = await db.query<{ cantidad: string }>(
      'SELECT count(*) AS cantidad FROM pedido_items WHERE cantidad <= 0'
    );
    expect(Number(rows[0].cantidad)).toBe(0);
  });

  it('no se aceptan cantidades no numericas', async () => {
    const antes = await contarPedidos();
    const res = await crearCon('muchos');

    // 500 sería que el servidor no validó el tipo de la cantidad.
    expect(res.status).not.toBe(500);
    expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(await contarPedidos()).toBe(antes);
  });

  it('no se aceptan cantidades con decimales ni mayores que 20', async () => {
    for (const cantidad of [1.5, 21, 1000000]) {
      const res = await crearCon(cantidad);
      expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    }
  });
});
