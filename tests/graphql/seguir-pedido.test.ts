import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { anonimo, barista } from './ayudas';
import { codigoDe, ejecutar, ESPRESSO_MEDIANO_COLOMBIA, idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';

const PEDIDO = `
  query SeguirPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      creadoEn
      mesa { id numero }
      items { cantidad subtotal producto { nombre } }
    }
  }
`;

const PEDIDOS_DE_LA_MESA = `
  query PedidosDeLaMesa($id: ID!, $estado: EstadoPedido, $limit: Int) {
    pedido(id: $id) {
      mesa { pedidos(estado: $estado, limit: $limit) { id estado } }
    }
  }
`;

interface PedidoSeguido {
  pedido: {
    id: string;
    estado: string;
    total: number;
    creadoEn: string;
    mesa: { id: string; numero: number } | null;
    items: { cantidad: number; subtotal: number; producto: { nombre: string } }[];
  } | null;
}

interface PedidosDeLaMesa {
  pedido: { mesa: { pedidos: { id: string; estado: string }[] } | null } | null;
}

let espresso: string;
let muffin: string;

async function nuevoPedido(mesaNumero: number | null): Promise<string> {
  const resultado = await crearEnMesa({
    mesaId: mesaNumero === null ? null : await idDeMesa(mesaNumero),
    items: [
      { productoId: espresso, cantidad: 2 },
      { productoId: muffin, cantidad: 1 },
    ],
  });
  if (!('pedido' in resultado)) throw new Error('No se pudo crear el pedido de prueba.');
  return String(resultado.pedido.id);
}

beforeAll(async () => {
  await resetear();
  await sembrar();
  espresso = await idDeProducto(ESPRESSO_MEDIANO_COLOMBIA);
  muffin = await idDeProducto(MUFFIN);
});

afterAll(async () => {
  await db.pool.end();
});

describe('pedido(id)', () => {
  it('CA-1: un anonimo ve estado, items y total', async () => {
    const id = await nuevoPedido(4);
    const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id }, anonimo());

    expect(respuesta.errors).toBeUndefined();
    const pedido = respuesta.data?.pedido;
    expect(pedido?.estado).toBe('PENDIENTE');
    expect(pedido?.total).toBe(17220);
    expect(pedido?.items).toEqual([
      { cantidad: 2, subtotal: 14720, producto: { nombre: ESPRESSO_MEDIANO_COLOMBIA } },
      { cantidad: 1, subtotal: 2500, producto: { nombre: MUFFIN } },
    ]);
  });

  it('CA-2: un id que no existe devuelve null', async () => {
    const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id: '999999' }, anonimo());
    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedido).toBeNull();
  });

  it('CA-3: un id que no es un numero devuelve null', async () => {
    for (const id of ['abc', '1 OR 1=1', '99999999999999999999']) {
      const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id }, anonimo());
      expect(respuesta.errors).toBeUndefined();
      expect(respuesta.data?.pedido).toBeNull();
    }
  });

  it('CA-4: un pedido para retirar no tiene mesa', async () => {
    const id = await nuevoPedido(null);
    const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id }, anonimo());
    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedido?.mesa).toBeNull();
  });

  it('CA-5: un pedido de la mesa 4 trae su numero', async () => {
    const id = await nuevoPedido(4);
    const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id }, anonimo());
    expect(respuesta.data?.pedido?.mesa?.numero).toBe(4);
    expect(respuesta.data?.pedido?.mesa?.id).toBe(String(await idDeMesa(4)));
  });

  it('CA-6: creadoEn es ISO 8601', async () => {
    const id = await nuevoPedido(4);
    const respuesta = await ejecutar<PedidoSeguido>(PEDIDO, { id }, anonimo());
    const creadoEn = respuesta.data?.pedido?.creadoEn ?? '';
    expect(creadoEn).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    expect(new Date(creadoEn).toISOString()).toBe(creadoEn);
  });
});

describe('Mesa.pedidos', () => {
  it('CA-7: la mesa trae sus pedidos, los mas nuevos primero', async () => {
    const primero = await nuevoPedido(7);
    const segundo = await nuevoPedido(7);
    await nuevoPedido(8);

    const respuesta = await ejecutar<PedidosDeLaMesa>(PEDIDOS_DE_LA_MESA, { id: primero }, barista());

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedido?.mesa?.pedidos.map((p) => p.id)).toEqual([segundo, primero]);
  });

  it('CA-8: la mesa filtra por estado y respeta el limit', async () => {
    const enPreparacion = await nuevoPedido(9);
    await nuevoPedido(9);
    await nuevoPedido(9);
    await db.query("UPDATE pedidos SET estado = 'preparando' WHERE id = $1", [enPreparacion]);

    const respuesta = await ejecutar<PedidosDeLaMesa>(
      PEDIDOS_DE_LA_MESA,
      { id: enPreparacion, estado: 'PENDIENTE', limit: 1 },
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    const lista = respuesta.data?.pedido?.mesa?.pedidos ?? [];
    expect(lista).toHaveLength(1);
    expect(lista[0].estado).toBe('PENDIENTE');
  });

  it('CA-9: un limit fuera de 1 a 50 da BAD_USER_INPUT', async () => {
    const id = await nuevoPedido(10);
    for (const limit of [0, 51, -1]) {
      const respuesta = await ejecutar<PedidosDeLaMesa>(PEDIDOS_DE_LA_MESA, { id, limit }, barista());
      expect(codigoDe(respuesta)).toBe('BAD_USER_INPUT');
      expect(respuesta.errors?.[0].message).toBe('El límite debe estar entre 1 y 50.');
    }
  });
});
