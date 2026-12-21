import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import * as db from '../../src/db';
import { sembrar } from '../../src/services/entorno-test.service';

// Con la base en memoria (npm test sin Docker) el catálogo arranca vacío.
beforeAll(async () => {
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

// Plan de la 002: precioMax y limite son filtros de GraphQL. La ruta REST
// sigue igual mientras exista y no los toma de la query string.
describe('GET /api/productos', () => {
  it.each([{ limite: 'abc' }, { limite: '-1' }, { precioMax: 'texto' }])(
    'ignora los filtros de GraphQL en la query string: %o',
    async (query) => {
      const res = await request(app).get('/api/productos').query(query);

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(CATALOGO.length);
    }
  );

  it('sigue filtrando por tipo', async () => {
    const res = await request(app).get('/api/productos').query({ tipo: 'pasteleria' });

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(CATALOGO.filter((p) => p.tipo === 'pasteleria').length);
  });
});
