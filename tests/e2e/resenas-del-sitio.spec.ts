import { expect, test } from '@playwright/test';

import { CLAVE_CLIENTE, reiniciarDatos } from './ayudas';

test.beforeEach(async ({ request }) => {
  await reiniciarDatos(request);
});

test('specs/007 CA-4 y CA-7: el cliente entra desde el sitio, publica una reseña y aparece con su nombre', async ({ page }) => {
  await page.goto('/');
  const lista = page.locator('#lista-resenas');
  const formResena = page.locator('#form-resena');
  await expect(lista).toContainText('Todavía no hay reseñas');
  // Sin sesión no hay formulario de reseña: el autor sale de la sesión.
  await expect(formResena).toBeHidden();

  const login = page.locator('#form-login');
  await login.locator('#login-usuario').fill('cliente');
  await login.locator('#login-contrasena').fill(CLAVE_CLIENTE);
  await login.getByRole('button', { name: 'Entrar' }).click();
  await expect(formResena).toBeVisible();
  await expect(page.locator('#sesion-nombre')).toHaveText('Cliente');

  await page.locator('#resena-calificacion').selectOption('4');
  await page.locator('#resena-texto').fill('Muy rico el filtrado de Etiopía');
  await formResena.getByRole('button', { name: 'Publicar reseña' }).click();
  await expect(page.locator('#resena-feedback')).toHaveText('¡Gracias por tu reseña!');

  const resena = lista.locator('.review', { hasText: 'Muy rico el filtrado de Etiopía' });
  await expect(resena.locator('.review-author')).toHaveText('Cliente');
  await expect(resena.locator('.review-stars')).toHaveText('★★★★');
});
