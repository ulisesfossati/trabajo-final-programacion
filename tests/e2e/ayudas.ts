import { expect, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Claves de la barista y del cliente en el servidor que levanta
 * playwright.config.ts. No son claves reales: sólo existen en la base en
 * memoria de los E2E.
 */
export const CLAVE_BARISTA = 'barista-e2e';
export const CLAVE_CLIENTE = 'cliente-e2e';

/** resetear y sembrar (spec 000, HU-3): cada recorrido arranca con los mismos datos. */
export async function reiniciarDatos(request: APIRequestContext): Promise<void> {
  const res = await request.post('/graphql', { data: { query: 'mutation { resetear sembrar }' } });
  expect(res.ok()).toBe(true);
  expect((await res.json()).data).toEqual({ resetear: true, sembrar: true });
}

/** Consulta /graphql con las cookies de la página (la sesión de quien navega). */
export async function consultar<T>(page: Page, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await page.request.post('/graphql', { data: { query, variables } });
  const cuerpo = await res.json();
  expect(cuerpo.errors).toBeUndefined();
  return cuerpo.data as T;
}

/**
 * Lo que hace un cliente en el sitio: dos muffins y una porción de torta, a la
 * mesa elegida ('' es para retirar en la barra). Devuelve el número del pedido.
 */
export async function enviarPedidoDesdeElSitio(page: Page, mesa: string): Promise<string> {
  await page.goto('/');

  const muffin = page.locator('.product-card', { hasText: 'Muffin de chocolate' });
  const torta = page.locator('.product-card', { hasText: 'Porción de torta selva negra' });
  await muffin.getByRole('button', { name: 'Agregar' }).click();
  await muffin.getByRole('button', { name: 'Agregar' }).click();
  await torta.getByRole('button', { name: 'Agregar' }).click();

  const carrito = page.locator('#carrito');
  await expect(carrito.locator('.cart-item')).toHaveCount(2);
  await expect(carrito.locator('.cart-item', { hasText: 'Muffin de chocolate' })).toContainText('2');

  await page.locator('#pedido-mesa').selectOption(mesa);
  await page.getByRole('button', { name: 'Enviar pedido a la barra' }).click();

  const aviso = page.locator('#pedido-feedback');
  await expect(aviso).toHaveText(/¡Pedido #\d+ recibido!/);
  const numero = (await aviso.textContent())?.match(/#(\d+)/)?.[1];
  expect(numero).toBeDefined();
  return numero as string;
}
