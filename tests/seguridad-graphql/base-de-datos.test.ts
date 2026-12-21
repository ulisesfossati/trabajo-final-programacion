import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { barista } from '../graphql/ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN } from '../graphql/ayudas-pedidos';

/**
 * Batería de inyección SQL del TP4 (fallas 2 y 3) sobre POST /graphql.
 * El texto de ataque va en las variables, como lo mandaría un navegador.
 * La del login (1) y la del reporte (4) se suman cuando existan sus resolvers.
 */

const MENU = `
  query Menu($filtro: FiltroProductos) {
    productos(filtro: $filtro, limit: 50) { nombre descripcion variedad { nombre } }
  }
`;

const PEDIDOS_DE_MESA = `
  query PedidosDeMesa($mesaId: Int) {
    pedidos(mesaId: $mesaId, limit: 50) { id mesa { numero } }
  }
`;

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id }
  }
`;

interface Producto {
  nombre: string;
  descripcion: string;
  variedad: { nombre: string } | null;
}

async function catalogo(filtro: Record<string, unknown>): Promise<Producto[]> {
  const res = await request(app).post('/graphql').set('Content-Type', 'application/json').send({ query: MENU, variables: { filtro } });
  expect(res.status).toBe(200);
  return res.body.data?.productos ?? [];
}

async function pedidoEn(mesa: number): Promise<void> {
  const input = { mesaId: await idDeMesa(mesa), items: [{ productoId: await idDeProducto(MUFFIN), cantidad: 1 }] };
  const respuesta = await ejecutar(CREAR_PEDIDO, { input }, barista());
  expect(respuesta.errors).toBeUndefined();
}

beforeAll(async () => {
  await resetear();
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

describe('Falla 2: inyección SQL en los filtros del catálogo', () => {
  it('la búsqueda del catálogo no se puede ampliar con SQL', async () => {
    const payload = "' or '1'='1";
    const productos = await catalogo({ texto: payload });

    const escaparon = productos.filter((p) => !`${p.nombre} ${p.descripcion}`.toLowerCase().includes(payload));
    expect(escaparon).toEqual([]);
  });

  it('el filtro por origen no se puede ampliar con SQL', async () => {
    const productos = await catalogo({ origen: "Colombia' OR '1'='1" });

    expect(productos.filter((p) => p.variedad?.nombre !== 'Colombia')).toEqual([]);
  });
});

describe('Falla 3: inyección SQL en el filtro por mesa', () => {
  beforeAll(async () => {
    await pedidoEn(2);
    await pedidoEn(6);
  });

  it('un texto en mesaId se rechaza antes de llegar a la base', async () => {
    const respuesta = await ejecutar(PEDIDOS_DE_MESA, { mesaId: "' OR '1'='1" }, barista());

    expect(respuesta.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(respuesta.data).toBeUndefined();
  });

  it('el filtro por mesa no devuelve pedidos de otras mesas', async () => {
    const respuesta = await ejecutar<{ pedidos: { mesa: { numero: number } | null }[] }>(
      PEDIDOS_DE_MESA,
      { mesaId: await idDeMesa(2) },
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedidos.length).toBeGreaterThan(0);
    expect(respuesta.data?.pedidos.filter((p) => p.mesa?.numero !== 2)).toEqual([]);
  });
});
