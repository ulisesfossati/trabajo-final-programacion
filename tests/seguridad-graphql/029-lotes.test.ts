import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { opcionesDeApollo } from '../../src/graphql/servidor';

const MENSAJE = 'Se acepta una sola operación por petición.';

afterAll(async () => {
  await db.pool.end();
});

function enviar(cuerpo: unknown) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send(JSON.stringify(cuerpo));
}

/** CA-1: 400, un único error BAD_USER_INPUT con el mensaje fijo, sin data. */
function esperarRechazo(res: request.Response): void {
  expect(res.status).toBe(400);
  expect(Array.isArray(res.body)).toBe(false);
  expect(res.body.data).toBeUndefined();
  expect(res.body.errors).toHaveLength(1);
  expect(res.body.errors[0].message).toBe(MENSAJE);
  expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
}

describe('falla 29: batching sin límite', () => {
  it('CA-1: un arreglo de operaciones responde 400 con BAD_USER_INPUT', async () => {
    const res = await enviar([{ query: '{ __typename }' }, { query: 'query Dos { __typename }' }]);
    esperarRechazo(res);
  });

  it('CA-2: un arreglo de 500 operaciones no ejecuta ninguna', async () => {
    const lote = Array.from({ length: 500 }, (_, i) => ({ query: `query Q${i} { __typename }` }));
    const res = await enviar(lote);

    esperarRechazo(res);
    expect(JSON.stringify(res.body)).not.toContain('"__typename"');
  });

  it('CA-3: una mutacion dentro de un arreglo no se ejecuta', async () => {
    const contar = async () => Number((await db.query<{ n: string }>('SELECT count(*) AS n FROM comentarios')).rows[0].n);
    const antes = await contar();

    const res = await enviar([
      { query: 'mutation { crearResena(texto: "Reseña colada en un lote", puntaje: 5) { id } }' },
      { query: '{ __typename }' },
    ]);

    esperarRechazo(res);
    expect(await contar()).toBe(antes);
  });

  it('CA-4: un arreglo de una operacion o vacio tambien se rechaza', async () => {
    esperarRechazo(await enviar([{ query: '{ __typename }' }]));
    esperarRechazo(await enviar([]));
  });

  it('CA-5: una operacion sola responde 200', async () => {
    const res = await enviar({ query: '{ __typename }' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ __typename: 'Query' });
  });

  it('CA-6: un documento con dos operaciones ejecuta solo la elegida', async () => {
    const res = await enviar({
      query: 'query Uno { uno: __typename } query Dos { dos: __typename }',
      operationName: 'Dos',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ dos: 'Query' });
  });

  it('CA-7: el batching de apollo esta apagado', () => {
    const opciones = opcionesDeApollo('test');

    expect(Object.prototype.hasOwnProperty.call(opciones, 'allowBatchedHttpRequests')).toBe(true);
    expect(opciones.allowBatchedHttpRequests).toBe(false);
  });
});
