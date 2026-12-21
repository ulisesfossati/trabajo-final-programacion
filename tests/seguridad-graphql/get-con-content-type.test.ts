import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';

/**
 * Aviso GHSA-9q82-xgwf-vj6h de Apollo 4 (spec 000, CA-19 y CA-20): un GET con
 * Content-Type message/… esquiva el paso previo de CORS y csrfPrevention lo deja
 * pasar. Un GET a /graphql sólo pasa sin Content-Type o con application/json.
 */

const MENSAJE = 'El tipo de contenido no está permitido.';

afterAll(async () => {
  await db.pool.end();
});

function getCon(contentType: string) {
  return request(app).get(`/graphql?query=${encodeURIComponent('{ __typename }')}`).set('Content-Type', contentType);
}

function esperar415(res: request.Response): void {
  expect(res.status).toBe(415);
  expect(res.body.data).toBeUndefined();
  expect(res.body.errors).toHaveLength(1);
  expect(res.body.errors[0].message).toBe(MENSAJE);
  expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
}

describe('aviso de Apollo 4: GET a /graphql sólo con json', () => {
  it('CA-19: un get con content-type message/http responde 415', async () => {
    esperar415(await getCon('message/http'));
  });

  it('CA-19: un get con text/plain responde 415', async () => {
    esperar415(await getCon('text/plain'));
  });

  it('CA-20: un get con application/json responde la consulta', async () => {
    for (const tipo of ['application/json', 'application/json; charset=utf-8']) {
      const res = await getCon(tipo);
      expect(res.status, tipo).toBe(200);
      expect(res.body.data.__typename, tipo).toBe('Query');
    }
  });
});
