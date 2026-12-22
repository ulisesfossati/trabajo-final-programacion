import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/** F7 (specs/007-resenas), parte del sitio: login y reseñas por /graphql. */

const PUBLICO = path.join(__dirname, '../../src/public');
const appJs = fs.readFileSync(path.join(PUBLICO, 'js/app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(PUBLICO, 'index.html'), 'utf8');

describe('F7: login y reseñas del sitio', () => {
  it('CA-10: app.js no hace fetch propio ni llama a /api', () => {
    expect(appJs).not.toMatch(/\bfetch\s*\(/);
    expect(appJs).not.toContain('/api');
  });

  it('CA-11: las reseñas usan las operaciones Resenas y CrearResena', () => {
    expect(appJs).toContain('query Resenas');
    expect(appJs).toContain('mutation CrearResena($texto: String!, $puntaje: Int!)');
  });

  it('CA-12: el formulario ya no pide el autor: lo pone el servidor desde la sesión', () => {
    expect(indexHtml).not.toContain('id="resena-autor"');
    expect(appJs).not.toContain('resena-autor');
  });

  it('CA-13: el sitio tiene login, logout y consulta quién está logueado', () => {
    expect(appJs).toContain('mutation Login($usuario: String!, $contrasena: String!)');
    expect(appJs).toContain('mutation Logout');
    expect(appJs).toContain('query Yo');
    expect(indexHtml).toContain('id="form-login"');
  });

  it('CA-14: lo que viene del servidor se muestra con textContent, nunca con innerHTML', () => {
    expect(appJs).not.toMatch(/innerHTML|insertAdjacentHTML/);
  });

  it('CA-15: el HTML no tiene scripts en línea (la CSP los bloquea)', () => {
    const scripts = [...indexHtml.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
    expect(scripts.length).toBeGreaterThan(0);
    for (const etiqueta of scripts) expect(etiqueta).toContain('src=');
  });
});
