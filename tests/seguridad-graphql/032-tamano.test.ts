import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';

const KB = 1024;
const MENSAJE_TAMANO = 'La petición supera el tamaño máximo permitido (100 KB).';
const MENSAJE_JSON = 'El cuerpo de la petición no es un JSON válido.';

afterAll(async () => {
  await db.pool.end();
});

/** Un `{ __typename }` válido, estirado con un comentario hasta pesar `bytes` en total. */
function documentoDe(bytes: number): string {
  const vacio = JSON.stringify({ query: '# \n{ __typename }' });
  const cuerpo = JSON.stringify({ query: `# ${'x'.repeat(bytes - vacio.length)}\n{ __typename }` });
  expect(Buffer.byteLength(cuerpo)).toBe(bytes);
  return cuerpo;
}

function enviar(cuerpo: string) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send(cuerpo);
}

function esperarError(res: request.Response, estado: number, mensaje: string): void {
  expect(res.status).toBe(estado);
  expect(res.body.data).toBeUndefined();
  expect(res.body.errors).toHaveLength(1);
  expect(res.body.errors[0].message).toBe(mensaje);
  expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
}

describe('falla 32: tamaño de petición sin límite', () => {
  it('CA-1: un cuerpo de mas de 100 KB responde 413 con BAD_USER_INPUT', async () => {
    esperarError(await enviar(documentoDe(150 * KB)), 413, MENSAJE_TAMANO);
  });

  it('CA-2: el cuerpo rechazado no ejecuta nada', async () => {
    const res = await enviar(documentoDe(150 * KB));

    expect(res.status).toBe(413);
    expect(res.body).not.toHaveProperty('data');
    expect(JSON.stringify(res.body)).not.toContain('"__typename"');
  });

  it('CA-3: un cuerpo de 90 KB se procesa', async () => {
    const res = await enviar(documentoDe(90 * KB));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ __typename: 'Query' });
  });

  it('CA-4: el limite cuenta tambien las variables', async () => {
    const cuerpo = JSON.stringify({
      query: 'query Tipo($nombre: String!) { __type(name: $nombre) { name } }',
      variables: { nombre: 'y'.repeat(150 * KB) },
    });

    esperarError(await enviar(cuerpo), 413, MENSAJE_TAMANO);
  });

  it('CA-5: un cuerpo que no es JSON responde 400 con BAD_USER_INPUT y no repite lo recibido', async () => {
    const res = await enviar('{"query": "<script>alert(1)</script>');

    esperarError(res, 400, MENSAJE_JSON);
    expect(res.text).not.toContain('<script>');
    expect(res.text).not.toContain('position');
  });

  it('CA-6: el limite no alcanza a las otras rutas', async () => {
    const agente = request.agent(app);
    const { token } = (await agente.get('/api/csrf-token')).body as { token: string };

    const res = await agente
      .post('/api/admin/subir-archivo')
      .set('X-CSRF-Token', token)
      .send({ nombre: 'foto.png', contenidoBase64: 'A'.repeat(150 * KB) });

    // Sin sesión la ruta lo rechaza por otro motivo, pero no por el tamaño.
    expect(res.status).not.toBe(413);
    expect(res.body.errors).toBeUndefined();
  });
});
