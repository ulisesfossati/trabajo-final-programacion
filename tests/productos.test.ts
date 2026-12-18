import { it, beforeAll, describe, expect } from 'vitest';
import { agente, prepararBase, productoPorNombre } from './helpers';
import type { ProductoConPrecio } from '../src/tipos';

describe('Catálogo de productos', () => {
  beforeAll(async () => {
    await prepararBase();
  });

  it('GET /api/productos devuelve el catálogo completo', async () => {
    const res = await agente().get('/api/productos');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.productos)).toBe(true);
    expect(res.body.productos.length).toBe(20);
  });

  it('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const res = await agente().get('/api/productos');
    const nombres = res.body.productos.map((p: ProductoConPrecio) => p.nombre);

    expect(nombres).toContain('Espresso Pocillo Colombia');
    expect(nombres).toContain('Filtrado Taza grande Etiopía');
    expect(nombres).toContain('Muffin de chocolate');
    expect(nombres).toContain('Porción de torta selva negra');
  });

  it('GET /api/productos?tipo=espresso devuelve los 9 espressos', async () => {
    const res = await agente().get('/api/productos?tipo=espresso');
    expect(res.status).toBe(200);
    expect(res.body.productos.length).toBe(9);
    expect(res.body.productos.every((p: ProductoConPrecio) => p.tipo === 'espresso')).toBe(true);
  });

  it('GET /api/productos?tipo=pasteleria devuelve 2 productos', async () => {
    const res = await agente().get('/api/productos?tipo=pasteleria');
    expect(res.status).toBe(200);
    expect(res.body.productos.length).toBe(2);
  });

  it('GET /api/productos?variedad=Colombia filtra por origen', async () => {
    const res = await agente().get('/api/productos?variedad=Colombia');
    expect(res.status).toBe(200);
    expect(res.body.productos.length).toBe(6);
    expect(res.body.productos.every((p: ProductoConPrecio) => p.variedad === 'Colombia')).toBe(true);
  });

  it('el precio final se calcula como costo del café + precio base', async () => {
    const res = await agente().get('/api/productos');
    const producto = res.body.productos.find((p: ProductoConPrecio) => p.nombre === 'Espresso Pocillo Brasil');

    // 18 g x $140 + $2500 de precio base
    expect(Number(producto.precio)).toBe(5020);
  });

  it('los precios del parcial se respetan en todo el catálogo', async () => {
    const res = await agente().get('/api/productos');
    const porNombre: Record<string, number> = {};
    res.body.productos.forEach((p: ProductoConPrecio) => { porNombre[p.nombre] = Number(p.precio); });

    expect(porNombre['Espresso Pocillo Brasil']).toBe(5020);
    expect(porNombre['Espresso Taza grande Etiopía']).toBe(11140);
    expect(porNombre['Filtrado Pocillo Brasil']).toBe(4040);
    expect(porNombre['Filtrado Taza grande Etiopía']).toBe(9200);
    expect(porNombre['Muffin de chocolate']).toBe(2500);
    expect(porNombre['Porción de torta selva negra']).toBe(4200);
  });

  it('GET /api/productos/:id devuelve un producto', async () => {
    const brasil = await productoPorNombre('Espresso Pocillo Brasil');

    const res = await agente().get(`/api/productos/${brasil.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(brasil.id);
    expect(res.body.tipo).toBe('espresso');
  });

  it('GET /api/productos/:id inexistente devuelve 404', async () => {
    const res = await agente().get('/api/productos/99999');
    expect(res.status).toBe(404);
  });
});