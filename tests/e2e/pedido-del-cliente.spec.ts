import { expect, test } from '@playwright/test';

import { consultar, enviarPedidoDesdeElSitio, reiniciarDatos } from './ayudas';

test.beforeEach(async ({ request }) => {
  await reiniciarDatos(request);
});

test('specs/004 CA-1 y CA-13: un cliente arma un pedido en el sitio y lo envía a la mesa 4', async ({ page }) => {
  const id = await enviarPedidoDesdeElSitio(page, '4');

  await expect(page.locator('#pedido-feedback')).toContainText('Te lo llevamos a la mesa 4.');
  await expect(page.locator('#carrito')).toContainText('El carrito está vacío.');

  // El pedido quedó guardado como lo armó: PENDIENTE, en la mesa 4 y con el
  // total del servidor (2 muffins de 2500 y una porción de torta de 4200).
  const { pedido } = await consultar<{
    pedido: { estado: string; total: number; mesa: { numero: number }; items: { cantidad: number; producto: { nombre: string } }[] };
  }>(page, 'query ($id: ID!) { pedido(id: $id) { estado total mesa { numero } items { cantidad producto { nombre } } } }', { id });

  expect(pedido.estado).toBe('PENDIENTE');
  expect(pedido.mesa.numero).toBe(4);
  expect(pedido.total).toBe(9200);
  expect(pedido.items.map((i) => [i.producto.nombre, i.cantidad]).sort()).toEqual([
    ['Muffin de chocolate', 2],
    ['Porción de torta selva negra', 1],
  ]);
});
