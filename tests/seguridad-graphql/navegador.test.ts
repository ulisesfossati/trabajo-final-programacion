import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sembrar } from '../../src/services/entorno-test.service';

/**
 * Batería del navegador del TP4 (fallas 5, 7 y 8) sobre POST /graphql.
 * El XSS guardado de las reseñas (6) está en la batería de reseñas.
 */

const HOSTIL = '<img src=x onerror=alert(1)>';

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id }
  }
`;

function graphql(query: string, variables: Record<string, unknown> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send({ query, variables });
}

function mensajes(cuerpo: { errors?: { message: string }[] }): string[] {
  return (cuerpo.errors ?? []).map((error) => error.message);
}

beforeAll(async () => {
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

describe('Fallas 5 y 7: XSS reflejado en los errores', () => {
  it('un producto con HTML no vuelve en el mensaje', async () => {
    const res = await graphql(CREAR_PEDIDO, { input: { items: [{ productoId: HOSTIL, cantidad: 1 }] } });

    expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    for (const mensaje of mensajes(res.body)) {
      expect(mensaje).not.toContain('<img');
      expect(mensaje).not.toContain('onerror');
    }
  });

  it('un id con HTML en pedido(id) devuelve null, sin eco', async () => {
    const res = await graphql('query SeguirPedido($id: ID!) { pedido(id: $id) { id } }', { id: HOSTIL });

    expect(res.status).toBe(200);
    expect(res.body.data.pedido).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain('<img');
  });

  // Apollo arma este mensaje antes de llegar a los resolvers y repite el valor
  // ("Variable $input got invalid value ..."). Lo tapa formatearError (specs/031).
  it.todo('una cantidad con HTML en las variables no vuelve en el mensaje');
});

describe('Falla 8: CSRF', () => {
  it('un POST /graphql con Content-Type text/plain se rechaza', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify({ query: CREAR_PEDIDO, variables: { input: { items: [{ productoId: '1', cantidad: 1 }] } } }));

    expect(res.status).toBe(400);
    expect(res.text).toContain('Cross-Site Request Forgery');
  });

  it('un formulario (application/x-www-form-urlencoded) se rechaza', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('query=%7B__typename%7D');

    expect(res.status).toBe(400);
  });

  it('una mutacion por GET se rechaza', async () => {
    const consulta = 'mutation { crearPedido(input: { items: [{ productoId: "1", cantidad: 1 }] }) { id } }';
    const res = await request(app)
      .get(`/graphql?query=${encodeURIComponent(consulta)}`)
      .set('apollo-require-preflight', 'true');

    expect(res.status).toBe(405);
  });
});
