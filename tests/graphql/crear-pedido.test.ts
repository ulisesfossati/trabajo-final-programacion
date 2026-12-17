import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { sembrar } from '../../src/services/entorno-test.service';
import { anonimo } from './ayudas';
import {
  codigoDe,
  contarPedidos,
  ejecutar,
  ESPRESSO_MEDIANO_COLOMBIA,
  idDeMesa,
  idDeProducto,
  MUFFIN,
  productoDadoDeBaja,
} from './ayudas-pedidos';

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id estado total }
  }
`;

interface PedidoCreado {
  crearPedido: { id: string; estado: string; total: number };
}

let espresso: string;
let muffin: string;

beforeAll(async () => {
  await sembrar();
  espresso = await idDeProducto(ESPRESSO_MEDIANO_COLOMBIA);
  muffin = await idDeProducto(MUFFIN);
});

afterAll(async () => {
  await db.pool.end();
});

function crear(input: Record<string, unknown>) {
  return ejecutar<PedidoCreado>(CREAR_PEDIDO, { input }, anonimo());
}

/** Crea el pedido y comprueba que falló con BAD_USER_INPUT sin guardar nada. */
async function rechazado(input: Record<string, unknown>) {
  const antes = await contarPedidos();
  const respuesta = await crear(input);
  expect(codigoDe(respuesta)).toBe('BAD_USER_INPUT');
  expect(respuesta.data?.crearPedido ?? null).toBeNull();
  expect(await contarPedidos()).toBe(antes);
  return respuesta;
}

function itemCon(cantidad: number) {
  return { mesaId: 4, items: [{ productoId: espresso, cantidad }] };
}

describe('crearPedido', () => {
  it('CA-1: el pedido del enunciado queda PENDIENTE con total 17220', async () => {
    const respuesta = await crear({
      mesaId: await idDeMesa(4),
      items: [
        { productoId: espresso, cantidad: 2 },
        { productoId: muffin, cantidad: 1 },
      ],
    });

    expect(respuesta.errors).toBeUndefined();
    const pedido = respuesta.data?.crearPedido;
    expect(pedido?.estado).toBe('PENDIENTE');
    expect(pedido?.total).toBe(17220);

    const { rows } = await db.query<{ numero: number; items: string }>(
      `SELECT m.numero, (SELECT count(*) FROM pedido_items i WHERE i.pedido_id = p.id) AS items
         FROM pedidos p JOIN mesas m ON m.id = p.mesa_id
        WHERE p.id = $1`,
      [pedido?.id]
    );
    expect(rows[0].numero).toBe(4);
    expect(Number(rows[0].items)).toBe(2);
  });

  it('CA-2: sin mesaId queda para retirar', async () => {
    const respuesta = await crear({ items: [{ productoId: muffin, cantidad: 1 }] });

    expect(respuesta.errors).toBeUndefined();
    const { rows } = await db.query<{ mesa_id: number | null }>('SELECT mesa_id FROM pedidos WHERE id = $1', [
      respuesta.data?.crearPedido.id,
    ]);
    expect(rows[0].mesa_id).toBeNull();
  });

  it('CA-3: rechaza cantidad 0 con BAD_USER_INPUT', async () => {
    const respuesta = await rechazado(itemCon(0));
    expect(respuesta.errors?.[0].message).toContain('La cantidad debe estar entre 1 y 20.');
  });

  it('CA-4: rechaza cantidad 21 con BAD_USER_INPUT', async () => {
    await rechazado(itemCon(21));
  });

  it('CA-5: rechaza cantidad 1,5 con BAD_USER_INPUT', async () => {
    await rechazado(itemCon(1.5));
  });

  it('CA-6: rechaza cantidad negativa con BAD_USER_INPUT', async () => {
    await rechazado(itemCon(-5));
    const { rows } = await db.query<{ cantidad: string }>('SELECT count(*) AS cantidad FROM pedidos WHERE total < 0');
    expect(Number(rows[0].cantidad)).toBe(0);
  });

  it('CA-7: rechaza una lista vacia con BAD_USER_INPUT', async () => {
    const respuesta = await rechazado({ mesaId: 4, items: [] });
    expect(respuesta.errors?.[0].message).toContain('El pedido debe tener entre 1 y 20 ítems.');
  });

  it('CA-8: rechaza 21 items con BAD_USER_INPUT', async () => {
    const items = Array.from({ length: 21 }, () => ({ productoId: espresso, cantidad: 1 }));
    const respuesta = await rechazado({ mesaId: 4, items });
    expect(respuesta.errors?.[0].message).toContain('El pedido debe tener entre 1 y 20 ítems.');
  });

  it('CA-9: una mesa que no existe da BAD_USER_INPUT', async () => {
    const respuesta = await rechazado({ mesaId: 99, items: [{ productoId: muffin, cantidad: 1 }] });
    expect(respuesta.errors?.[0].message).toBe('La mesa no existe.');
    await rechazado({ mesaId: 0, items: [{ productoId: muffin, cantidad: 1 }] });
    await rechazado({ mesaId: -1, items: [{ productoId: muffin, cantidad: 1 }] });
  });

  it('CA-10: un producto que no existe da BAD_USER_INPUT', async () => {
    const respuesta = await rechazado({ mesaId: 4, items: [{ productoId: '999999', cantidad: 1 }] });
    expect(respuesta.errors?.[0].message).toBe('Uno de los productos del pedido no existe.');
    await rechazado({ mesaId: 4, items: [{ productoId: '1 OR 1=1', cantidad: 1 }] });
  });

  it('CA-11: un producto dado de baja da BAD_USER_INPUT', async () => {
    const deBaja = await productoDadoDeBaja();
    const respuesta = await rechazado({ mesaId: 4, items: [{ productoId: deBaja, cantidad: 1 }] });
    expect(respuesta.errors?.[0].message).toBe('Uno de los productos del pedido no existe.');
  });

  it('CA-12: el mensaje no repite lo que se mando', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const respuesta = await rechazado({ mesaId: 4, items: [{ productoId: hostil, cantidad: 1 }] });
    for (const error of respuesta.errors ?? []) {
      expect(error.message).not.toContain(hostil);
      expect(error.message).not.toContain('<img');
    }
  });

  it('CA-13: subtotal y total salen de calcularPrecio', async () => {
    const respuesta = await crear({
      items: [
        { productoId: espresso, cantidad: 3 },
        { productoId: muffin, cantidad: 2 },
      ],
    });

    const id = respuesta.data?.crearPedido.id;
    const { rows } = await db.query<{ precio_unitario: string; cantidad: number }>(
      'SELECT precio_unitario, cantidad FROM pedido_items WHERE pedido_id = $1 ORDER BY id',
      [id]
    );
    expect(rows.map((fila) => Number(fila.precio_unitario))).toEqual([7360, 2500]);
    expect(respuesta.data?.crearPedido.total).toBe(7360 * 3 + 2500 * 2);
  });
});
