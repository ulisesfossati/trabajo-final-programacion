import { expect, test } from '@playwright/test';

import { CLAVE_CLIENTE, consultar, reiniciarDatos } from './ayudas';

test.beforeEach(async ({ request }) => {
  await reiniciarDatos(request);
});

test('specs/007 CA-4, CA-6 y CA-7: el sitio lista las reseñas y sólo publica con sesión, con el nombre del usuario', async ({ page }) => {
  await page.goto('/');
  const lista = page.locator('#lista-resenas');
  const aviso = page.locator('#resena-feedback');
  await expect(lista).toContainText('Todavía no hay reseñas');

  await page.locator('#resena-calificacion').selectOption('4');
  await page.locator('#resena-texto').fill('Muy rico el filtrado de Etiopía');
  await page.getByRole('button', { name: 'Publicar reseña' }).click();
  await expect(aviso).toHaveText('Para publicar una reseña tenés que iniciar sesión.');
  await expect(lista).toContainText('Todavía no hay reseñas');

  // Con sesión (la misma cookie que deja el login de cualquier pantalla), el
  // autor sale del usuario: el sitio ya no lo pide.
  await consultar(page, 'mutation ($u: String!, $c: String!) { login(usuario: $u, contrasena: $c) { nombre } }', {
    u: 'cliente',
    c: CLAVE_CLIENTE,
  });
  await page.getByRole('button', { name: 'Publicar reseña' }).click();
  await expect(aviso).toHaveText('¡Gracias por tu reseña!');

  const resena = lista.locator('.review', { hasText: 'Muy rico el filtrado de Etiopía' });
  await expect(resena.locator('.review-author')).toHaveText('Cliente');
  await expect(resena.locator('.review-stars')).toHaveText('★★★★');
});
