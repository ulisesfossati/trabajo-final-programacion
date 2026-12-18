import { it, beforeAll, describe, expect } from 'vitest';
import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

describe('Pedidos', () => {
  beforeAll(async () => {
    await prepararBase();
  });

  it('POST /api/pedidos calcula el total del pedido', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
    const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

    const res = await postConToken(agente(), '/api/pedidos', {
      mesa: '3',
      cliente: 'Ana',
      items: [
        { productoId: espresso.id, cantidad: 2 },
        { productoId: muffin.id, cantidad: 1 },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.mesa).toBe('3');
    expect(res.body.cliente).toBe('Ana');
    expect(res.body.estado).toBe('abierto');
    // 5740 x 2 + 2500 x 1 = 13980
    expect(Number(res.body.total)).toBe(13980);
    expect(res.body.items.length).toBe(2);
  });

  it('el total es la suma de calcularPrecio() por cantidad', async () => {
    const filtrado = await productoPorNombre('Filtrado Taza grande Brasil'); // $6700

    const res = await postConToken(agente(), '/api/pedidos', {
      mesa: '1',
      cliente: 'Beto',
      items: [{ productoId: filtrado.id, cantidad: 3 }],
    });

    expect(res.status).toBe(201);
    expect(Number(res.body.total)).toBe(6700 * 3);
  });

  it('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
    const res = await agente().get('/api/pedidos');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.pedidos)).toBe(true);
    expect(res.body.pedidos.length).toBeGreaterThanOrEqual(2);
  });

  it('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
    const etiopia = await productoPorNombre('Espresso Taza grande Etiopía'); // $11140

    const creado = await postConToken(agente(), '/api/pedidos', {
      mesa: '7',
      cliente: 'Caro',
      items: [{ productoId: etiopia.id, cantidad: 1 }],
    });

    const res = await agente().get(`/api/pedidos/${creado.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.cliente).toBe('Caro');
    expect(res.body.items.length).toBe(1);
    expect(Number(res.body.total)).toBe(11140);
  });

  it('el estado de un pedido se puede actualizar', async () => {
    const colombia = await productoPorNombre('Espresso Pocillo Colombia');

    const creado = await postConToken(agente(), '/api/pedidos', {
      mesa: '2',
      cliente: 'Dani',
      items: [{ productoId: colombia.id, cantidad: 1 }],
    });

    const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
      estado: 'preparando',
    });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('preparando');
  });
});