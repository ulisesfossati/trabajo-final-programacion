import { parse, validate } from 'graphql';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { reglasDeValidacion } from '../../src/graphql/seguridad';
import * as pedidos from '../../src/services/pedidos.service';
import { sembrar } from '../../src/services/entorno-test.service';
import { anonimo, barista } from '../graphql/ayudas';
import { codigoDe, ejecutar, idDeMesa, idDeProducto, MUFFIN } from '../graphql/ayudas-pedidos';
import { COLA_DE_LA_BARRA, esquemaParaValidar, MENU_DEL_SITIO } from './consultas-del-sitio';

/** Falla 27: consultas profundas (specs/027-consultas-profundas). */

const MENSAJE = 'La consulta supera la profundidad máxima permitida (6 niveles).';

const PROFUNDIDAD_7 = `
  query Profunda($id: ID!) {
    pedido(id: $id) { mesa { pedidos { mesa { pedidos { mesa { numero } } } } } }
  }
`;

const PROFUNDIDAD_6 = `
  query Profunda($id: ID!) {
    pedido(id: $id) { mesa { pedidos { mesa { pedidos { id } } } } }
  }
`;

let pedidoId: string;

beforeAll(async () => {
  await sembrar();
  const resultado = await pedidos.crearEnMesa({
    mesaId: await idDeMesa(4),
    items: [{ productoId: await idDeProducto(MUFFIN), cantidad: 1 }],
  });
  if (!('pedido' in resultado)) throw new Error('No se pudo crear el pedido de prueba.');
  pedidoId = String(resultado.pedido.id);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await db.pool.end();
});

function rechazadaPorProfundidad<Datos>(respuesta: { data?: Datos | null; errors?: readonly { message: string }[] }) {
  expect(respuesta.errors).toHaveLength(1);
  expect(respuesta.errors?.[0].message).toBe(MENSAJE);
  expect(respuesta.data).toBeUndefined();
}

describe('Falla 27: profundidad maxima', () => {
  it('CA-1: profundidad 7 se rechaza', async () => {
    const respuesta = await ejecutar(PROFUNDIDAD_7, { id: pedidoId }, barista());

    rechazadaPorProfundidad(respuesta);
    expect(codigoDe(respuesta)).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(respuesta.status).toBe(400);
  });

  it('CA-2: con profundidad 7 no corre ningun resolver', async () => {
    const obtener = vi.spyOn(pedidos, 'obtener');
    // Mesa.pedidos carga con el loader pedidosDeMesa, que llama a deMesas (specs/010).
    const deMesas = vi.spyOn(pedidos, 'deMesas');

    await ejecutar(PROFUNDIDAD_7, { id: pedidoId }, barista());

    expect(obtener).not.toHaveBeenCalled();
    expect(deMesas).not.toHaveBeenCalled();
    obtener.mockRestore();
    deMesas.mockRestore();
  });

  it('CA-3: profundidad 6 anda', async () => {
    const respuesta = await ejecutar<{ pedido: { mesa: { pedidos: unknown[] } } }>(
      PROFUNDIDAD_6,
      { id: pedidoId },
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pedido.mesa.pedidos.length).toBeGreaterThan(0);
  });

  it('CA-4: se cuenta la profundidad dentro de fragmentos', async () => {
    const respuesta = await ejecutar(
      `
        query Escondida($id: ID!) { pedido(id: $id) { ...Uno } }
        fragment Uno on Pedido { mesa { ...Dos } }
        fragment Dos on Mesa { pedidos { mesa { pedidos { mesa { numero } } } } }
      `,
      { id: pedidoId },
      barista()
    );

    rechazadaPorProfundidad(respuesta);
  });

  it('CA-5: se cuenta dentro de fragmentos en linea', async () => {
    const respuesta = await ejecutar(
      `
        query EnLinea($id: ID!) {
          pedido(id: $id) {
            ... on Pedido { mesa { ... on Mesa { pedidos { mesa { pedidos { mesa { numero } } } } } } }
          }
        }
      `,
      { id: pedidoId },
      barista()
    );

    rechazadaPorProfundidad(respuesta);
  });

  it('CA-6: una mutacion profunda se rechaza', async () => {
    const respuesta = await ejecutar(
      `
        mutation Profunda {
          crearPedido(input: { items: [{ productoId: "1", cantidad: 1 }] }) {
            mesa { pedidos { mesa { pedidos { mesa { numero } } } } }
          }
        }
      `,
      {},
      anonimo()
    );

    rechazadaPorProfundidad(respuesta);
  });

  it('CA-7: la barra y el menu pasan el limite', () => {
    const esquema = esquemaParaValidar();
    for (const operacion of [COLA_DE_LA_BARRA, MENU_DEL_SITIO]) {
      expect(validate(esquema, parse(operacion), reglasDeValidacion)).toEqual([]);
    }
  });

  it('el mensaje no repite la consulta', async () => {
    const respuesta = await ejecutar(PROFUNDIDAD_7, { id: pedidoId }, barista());
    expect(respuesta.errors?.[0].message).not.toContain('pedidos');
  });
});
