import { expect, test } from '@playwright/test';

import { CLAVE_BARISTA, consultar, enviarPedidoDesdeElSitio, reiniciarDatos } from './ayudas';

test.beforeEach(async ({ request }) => {
  await reiniciarDatos(request);
});

test('specs/006 CA-8, CA-13 y CA-1: la barista ve en la cola el pedido del sitio y lo pasa a LISTO', async ({ browser, page }) => {
  // El cliente, en su propio navegador, manda un pedido para retirar.
  const cliente = await browser.newContext();
  const id = await enviarPedidoDesdeElSitio(await cliente.newPage(), '');
  await cliente.close();

  await page.goto('/barra.html');
  await page.locator('#login-usuario').fill('barista');
  await page.locator('#login-contrasena').fill(CLAVE_BARISTA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('#vista-cola')).toBeVisible();

  const pendientes = page.locator('#lista-pendientes');
  const enPreparacion = page.locator('#lista-en-preparacion');
  // El texto de la tarjeta va pegado («Pedido #1Para retirar»): el #1 no tiene que tomar el #12.
  const tarjeta = (lista: typeof pendientes) => lista.locator('.barra-pedido', { hasText: new RegExp(`Pedido #${id}(?!\\d)`) });

  await expect(tarjeta(pendientes)).toContainText('Para retirar');
  await expect(tarjeta(pendientes)).toContainText('2 × Muffin de chocolate');

  await tarjeta(pendientes).getByRole('button', { name: 'Empezar a preparar' }).click();
  await expect(tarjeta(enPreparacion)).toBeVisible();
  await expect(tarjeta(pendientes)).toHaveCount(0);

  await tarjeta(enPreparacion).getByRole('button', { name: 'Marcar como listo' }).click();
  // LISTO sale de la cola: ya no está en ninguna de las dos listas.
  await expect(tarjeta(enPreparacion)).toHaveCount(0);
  await expect(tarjeta(pendientes)).toHaveCount(0);

  const { pedido } = await consultar<{ pedido: { estado: string } }>(page, 'query ($id: ID!) { pedido(id: $id) { estado } }', { id });
  expect(pedido.estado).toBe('LISTO');
});
