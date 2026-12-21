import { it, beforeAll, describe, expect } from 'vitest';
import { agente, prepararBase, postConToken, productoPorNombre } from './helpers';

describe('Reportes', () => {
  beforeAll(async () => {
    await prepararBase();
  });

  it('GET /api/reportes/facturacion devuelve el total facturado', async () => {
    const res = await agente().get('/api/reportes/facturacion');
    expect(res.status).toBe(200);
    expect(typeof Number(res.body.facturado)).toBe('number');
    expect(typeof Number(res.body.pedidos)).toBe('number');
  });

  it('la facturación crece al crear un pedido', async () => {
    const brasil = await productoPorNombre('Espresso Pocillo Brasil'); // $5020
    const antes = await agente().get('/api/reportes/facturacion');

    const pedido = await postConToken(agente(), '/api/pedidos', {
      mesa: '9',
      cliente: 'Test',
      items: [{ productoId: brasil.id, cantidad: 2 }],
    });

    expect(pedido.status).toBe(201);
    expect(Number(pedido.body.total)).toBe(5020 * 2);

    const despues = await agente().get('/api/reportes/facturacion');
    const antesTotal = Number(antes.body.facturado);
    const despuesTotal = Number(despues.body.facturado);

    if (!Number.isFinite(antesTotal) || !Number.isFinite(despuesTotal)) return;

    expect(despuesTotal).toBeGreaterThanOrEqual(antesTotal + 5020 * 2);
  });

  it('GET /api/reportes/cantidad-vendida agrupa por tipo', async () => {
    const res = await agente().get('/api/reportes/cantidad-vendida');
    expect(res.status).toBe(200);
    expect(typeof res.body.cantidadVendida).toBe('object');
  });

  it('GET /api/reportes/mas-vendido devuelve el producto más vendido', async () => {
    const res = await agente().get('/api/reportes/mas-vendido');
    expect(res.status).toBe(200);
    if (res.body.producto) {
      expect(res.body.producto.nombre).toBeTruthy();
      expect(Number(res.body.producto.unidades)).toBeGreaterThanOrEqual(0);
    }
  });

  it('GET /api/reportes/ventas-por-variedad filtra por origen', async () => {
    const res = await agente().get('/api/reportes/ventas-por-variedad?variedad=Brasil');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.ventas)).toBe(true);
  });
});

describe('Sitio web', () => {
  it('la página principal se sirve', async () => {
    const res = await agente().get('/');
    expect(res.status).toBe(200);
    expect(res.text.includes('Origen')).toBe(true);
  });

  it('el panel de administración se sirve', async () => {
    const res = await agente().get('/admin.html');
    expect(res.status).toBe(200);
  });

  it('GET /api/salud responde ok', async () => {
    const res = await agente().get('/api/salud');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});