import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { resetear, sembrar } from '../../src/services/entorno-test.service';

/**
 * Los tests del catálogo del TP4 (tests/productos.test.ts), por POST /graphql.
 * Los originales siguen probando la ruta REST hasta que se borre.
 */

const MENU = `
  query Menu($filtro: FiltroProductos, $limit: Int) {
    productos(filtro: $filtro, limit: $limit) { id nombre tipo variedad { nombre } precio }
  }
`;

const PRODUCTO = `
  query Producto($id: ID!) {
    producto(id: $id) { id tipo }
  }
`;

interface Producto {
  id: string;
  nombre: string;
  tipo: string;
  variedad: { nombre: string } | null;
  precio: number;
}

function graphql(query: string, variables: Record<string, unknown>) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send({ query, variables });
}

// El catálogo tiene 20 productos: se pide el máximo para ver si sobra alguno.
async function catalogo(filtro?: Record<string, unknown>): Promise<Producto[]> {
  const res = await graphql(MENU, { filtro, limit: 50 });
  expect(res.status).toBe(200);
  expect(res.body.errors).toBeUndefined();
  return res.body.data.productos;
}

async function idDe(nombre: string): Promise<string> {
  const producto = (await catalogo()).find((p) => p.nombre === nombre);
  if (!producto) throw new Error(`El producto "${nombre}" no está en el catálogo.`);
  return producto.id;
}

beforeAll(async () => {
  await resetear();
  await sembrar();
});

afterAll(async () => {
  await db.pool.end();
});

describe('Catálogo del TP4 por GraphQL', () => {
  it('productos devuelve el catálogo completo', async () => {
    expect(await catalogo()).toHaveLength(20);
  });

  it('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const nombres = (await catalogo()).map((p) => p.nombre);

    expect(nombres).toContain('Espresso Pocillo Colombia');
    expect(nombres).toContain('Filtrado Taza grande Etiopía');
    expect(nombres).toContain('Muffin de chocolate');
    expect(nombres).toContain('Porción de torta selva negra');
  });

  it('el filtro tipo EXPRESO devuelve los 9 espressos', async () => {
    const productos = await catalogo({ tipo: 'EXPRESO' });

    expect(productos).toHaveLength(9);
    expect(productos.every((p) => p.tipo === 'EXPRESO')).toBe(true);
  });

  it('el filtro tipo PASTELERIA devuelve 2 productos', async () => {
    expect(await catalogo({ tipo: 'PASTELERIA' })).toHaveLength(2);
  });

  it('el filtro por origen Colombia devuelve sus 6 productos', async () => {
    const productos = await catalogo({ origen: 'Colombia' });

    expect(productos).toHaveLength(6); // 3 tamaños de espresso + 3 de filtrado
    expect(productos.every((p) => p.variedad?.nombre === 'Colombia')).toBe(true);
  });

  it('el precio final se calcula como costo del café + precio base', async () => {
    const producto = (await catalogo()).find((p) => p.nombre === 'Espresso Pocillo Brasil');

    // 18 g x $140 + $2500 de precio base
    expect(producto?.precio).toBe(5020);
  });

  it('los precios del parcial se respetan en todo el catálogo', async () => {
    const porNombre = Object.fromEntries((await catalogo()).map((p) => [p.nombre, p.precio]));

    expect(porNombre['Espresso Pocillo Brasil']).toBe(5020);
    expect(porNombre['Espresso Taza grande Etiopía']).toBe(11140);
    expect(porNombre['Filtrado Pocillo Brasil']).toBe(4040);
    expect(porNombre['Filtrado Taza grande Etiopía']).toBe(9200);
    expect(porNombre['Muffin de chocolate']).toBe(2500);
    expect(porNombre['Porción de torta selva negra']).toBe(4200);
  });

  it('producto(id) devuelve un producto', async () => {
    const id = await idDe('Espresso Pocillo Brasil');

    const res = await graphql(PRODUCTO, { id });

    expect(res.status).toBe(200);
    expect(res.body.data.producto).toEqual({ id, tipo: 'EXPRESO' });
  });

  // En REST era un 404; en GraphQL un producto que no existe es null (README, decisiones).
  it('producto(id) de un id que no existe devuelve null', async () => {
    const res = await graphql(PRODUCTO, { id: '99999' });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.producto).toBeNull();
  });
});
