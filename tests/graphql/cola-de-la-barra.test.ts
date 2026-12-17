import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { admin, anonimo, barista, cliente, contextoDe } from './ayudas';
import { codigoDe, ejecutar, idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';

const mozo = (): Contexto => contextoDe('mozo');

const COLA = `
  query Cola($mesaId: Int, $estado: EstadoPedido, $limit: Int) {
    pedidos(mesaId: $mesaId, estado: $estado, limit: $limit) { id estado mesa { numero } }
  }
`;

const CAMBIAR_ESTADO = `
  mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }
`;

interface Cola {
  pedidos: { id: string; estado: string; mesa: { numero: number } | null }[];
}

interface EstadoCambiado {
  cambiarEstadoPedido: { id: string; estado: string };
}

let muffin: string;

async function nuevoPedido(mesaNumero: number | null = null): Promise<string> {
  const resultado = await crearEnMesa({
    mesaId: mesaNumero === null ? null : await idDeMesa(mesaNumero),
    items: [{ productoId: muffin, cantidad: 1 }],
  });
  if (!('pedido' in resultado)) throw new Error('No se pudo crear el pedido de prueba.');
  return String(resultado.pedido.id);
}

async function ponerEnEstado(id: string, estado: string): Promise<void> {
  await db.query('UPDATE pedidos SET estado = $1 WHERE id = $2', [estado, id]);
}

async function estadoGuardado(id: string): Promise<string> {
  const { rows } = await db.query<{ estado: string }>('SELECT estado FROM pedidos WHERE id = $1', [id]);
  return rows[0].estado;
}

function cola(variables: Record<string, unknown>, contexto: Contexto) {
  return ejecutar<Cola>(COLA, variables, contexto);
}

function cambiar(id: string, estado: string, contexto: Contexto) {
  return ejecutar<EstadoCambiado>(CAMBIAR_ESTADO, { id, estado }, contexto);
}

beforeAll(async () => {
  await sembrar();
  muffin = await idDeProducto(MUFFIN);
});

beforeEach(async () => {
  await resetear();
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

describe('pedidos (la cola)', () => {
  it('CA-8: barista, mozo y admin ven la cola en orden de llegada', async () => {
    const primero = await nuevoPedido(4);
    const enPreparacion = await nuevoPedido(5);
    const tercero = await nuevoPedido();
    await ponerEnEstado(enPreparacion, 'preparando');

    for (const contexto of [barista(), mozo(), admin()]) {
      const respuesta = await cola({ estado: 'PENDIENTE' }, contexto);
      expect(respuesta.errors).toBeUndefined();
      expect(respuesta.data?.pedidos.map((p) => p.id)).toEqual([primero, tercero]);
      expect(respuesta.data?.pedidos.every((p) => p.estado === 'PENDIENTE')).toBe(true);
    }
  });

  it('CA-9: sin sesion da UNAUTHENTICATED', async () => {
    await nuevoPedido();
    const respuesta = await cola({}, anonimo());
    expect(codigoDe(respuesta)).toBe('UNAUTHENTICATED');
    expect(respuesta.data).toBeNull();
  });

  it('CA-10: un cliente recibe FORBIDDEN', async () => {
    await nuevoPedido();
    const respuesta = await cola({}, cliente());
    expect(codigoDe(respuesta)).toBe('FORBIDDEN');
    expect(respuesta.data).toBeNull();
  });

  it('CA-11: filtra por mesa', async () => {
    const deLaCuatro = await nuevoPedido(4);
    await nuevoPedido(5);
    await nuevoPedido();

    const respuesta = await cola({ mesaId: await idDeMesa(4) }, barista());

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedidos).toEqual([{ id: deLaCuatro, estado: 'PENDIENTE', mesa: { numero: 4 } }]);

    const invalida = await cola({ mesaId: 0 }, barista());
    expect(codigoDe(invalida)).toBe('BAD_USER_INPUT');
    expect(invalida.errors?.[0].message).toBe('La mesa no es válida.');
  });

  it('CA-12: respeta el limit y rechaza uno fuera de 1 a 50', async () => {
    await nuevoPedido();
    await nuevoPedido();
    await nuevoPedido();

    const respuesta = await cola({ limit: 2 }, barista());
    expect(respuesta.data?.pedidos).toHaveLength(2);

    for (const limit of [0, 51, 500]) {
      const fuera = await cola({ limit }, barista());
      expect(codigoDe(fuera)).toBe('BAD_USER_INPUT');
      expect(fuera.errors?.[0].message).toBe('El límite debe estar entre 1 y 50.');
    }
  });
});

describe('cambiarEstadoPedido', () => {
  it('CA-13: barista y admin avanzan el estado', async () => {
    const id = await nuevoPedido(4);

    const delBarista = await cambiar(id, 'EN_PREPARACION', barista());
    expect(delBarista.errors).toBeUndefined();
    expect(delBarista.data?.cambiarEstadoPedido).toEqual({ id, estado: 'EN_PREPARACION' });

    const seguido = await ejecutar<{ pedido: { estado: string } }>(
      'query SeguirPedido($id: ID!) { pedido(id: $id) { estado } }',
      { id },
      anonimo()
    );
    expect(seguido.data?.pedido.estado).toBe('EN_PREPARACION');

    const delAdmin = await cambiar(id, 'LISTO', admin());
    expect(delAdmin.data?.cambiarEstadoPedido.estado).toBe('LISTO');

    const entregado = await cambiar(id, 'ENTREGADO', barista());
    expect(entregado.data?.cambiarEstadoPedido.estado).toBe('ENTREGADO');
  });

  it('CA-13: un pedido pendiente se puede cancelar', async () => {
    const id = await nuevoPedido();
    const respuesta = await cambiar(id, 'CANCELADO', barista());
    expect(respuesta.data?.cambiarEstadoPedido.estado).toBe('CANCELADO');
  });

  it('CA-14: un mozo recibe FORBIDDEN', async () => {
    const id = await nuevoPedido();
    const respuesta = await cambiar(id, 'EN_PREPARACION', mozo());
    expect(codigoDe(respuesta)).toBe('FORBIDDEN');
    expect(await estadoGuardado(id)).toBe('abierto');
  });

  it('CA-15: sin sesion da UNAUTHENTICATED y un cliente FORBIDDEN', async () => {
    const id = await nuevoPedido();
    expect(codigoDe(await cambiar(id, 'EN_PREPARACION', anonimo()))).toBe('UNAUTHENTICATED');
    expect(codigoDe(await cambiar(id, 'EN_PREPARACION', cliente()))).toBe('FORBIDDEN');
    // Sin permiso no se revela si el pedido existe.
    expect(codigoDe(await cambiar('999999', 'EN_PREPARACION', cliente()))).toBe('FORBIDDEN');
    expect(await estadoGuardado(id)).toBe('abierto');
  });

  it('CA-16: una transicion invalida da BAD_USER_INPUT y no cambia nada', async () => {
    const casos: [string, string][] = [
      ['abierto', 'LISTO'],
      ['listo', 'EN_PREPARACION'],
      ['preparando', 'CANCELADO'],
      ['entregado', 'PENDIENTE'],
      ['cancelado', 'EN_PREPARACION'],
      ['abierto', 'PENDIENTE'],
    ];
    for (const [desde, hacia] of casos) {
      const id = await nuevoPedido();
      await ponerEnEstado(id, desde);

      const respuesta = await cambiar(id, hacia, barista());

      expect(codigoDe(respuesta)).toBe('BAD_USER_INPUT');
      expect(respuesta.errors?.[0].message).toBe('El pedido no puede pasar a ese estado.');
      expect(await estadoGuardado(id)).toBe(desde);
    }
  });

  it('CA-17: un id inexistente da NOT_FOUND', async () => {
    for (const id of ['999999', 'abc']) {
      const respuesta = await cambiar(id, 'EN_PREPARACION', barista());
      expect(codigoDe(respuesta)).toBe('NOT_FOUND');
      expect(respuesta.errors?.[0].message).toBe('El pedido no existe.');
    }
  });
});
