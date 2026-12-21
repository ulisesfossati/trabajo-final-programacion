import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { barista } from '../graphql/ayudas';
import { ejecutar, idDeProducto, MUFFIN } from '../graphql/ayudas-pedidos';
import { COLA_DE_LA_BARRA } from './consultas-del-sitio';

/** Falla 23 del TP4 (cabeceras) y XSS (5 y 7) en la pantalla de la barra. */

const PUBLICO = path.join(__dirname, '../../src/public');
const leer = (archivo: string) => fs.readFileSync(path.join(PUBLICO, archivo), 'utf8');

afterAll(async () => {
  await db.pool.end();
});

describe('Falla 23: cabeceras de barra.html', () => {
  it('barra.html se sirve con la misma CSP y las cabeceras de helmet', async () => {
    const barra = await request(app).get('/barra.html');
    const sitio = await request(app).get('/');

    expect(barra.status).toBe(200);
    expect(barra.headers['content-security-policy']).toBe(sitio.headers['content-security-policy']);
    expect(barra.headers['content-security-policy']).toContain("script-src 'self'");
    expect(barra.headers['content-security-policy']).toContain("script-src-attr 'none'");
    expect(barra.headers['x-content-type-options']).toBe('nosniff');
    expect(barra.headers['x-frame-options']).toBeDefined();
  });

  it('barra.html no tiene scripts dentro del HTML ni manejadores en atributos', () => {
    const html = leer('barra.html');

    // Cada <script> tiene src y está vacío: la CSP bloquearía uno en línea.
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) {
      expect(script).toMatch(/^<script src="\/js\/[a-z-]+\.js"><\/script>$/);
    }
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/javascript:/i);
  });

  it('barra.html carga el cliente de la API antes que su script', () => {
    const html = leer('barra.html');
    expect(html.indexOf('/js/graphql.js')).toBeGreaterThan(-1);
    expect(html.indexOf('/js/graphql.js')).toBeLessThan(html.indexOf('/js/barra.js'));
  });
});

describe('Fallas 5 y 7: barra.js', () => {
  it('pinta todo con textContent y no usa fetch propio', () => {
    const js = leer('js/barra.js');
    expect(js).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    expect(js).not.toMatch(/\bfetch\(/);
    expect(js).toContain('consultar(');
  });

  it('usa operaciones con nombre y los valores van en variables', () => {
    const js = leer('js/barra.js');
    expect(js).toContain('query ColaDeLaBarra');
    expect(js).toContain('mutation AvanzarPedido($id: ID!, $estado: EstadoPedido!)');
    // Nada se concatena dentro del texto de una operación.
    expect(js).not.toMatch(/(query|mutation) [A-Za-z]+[^']*' *\+/);
  });
});

describe('la cola cuando hay mas de 20 pedidos', () => {
  beforeAll(async () => {
    await resetear();
    await sembrar();
    const muffin = await idDeProducto(MUFFIN);
    for (let i = 0; i < 25; i++) {
      await crearEnMesa({ items: [{ productoId: muffin, cantidad: 1 }] });
    }
  });

  it('barra.js usa la misma consulta que se prueba contra los limites', () => {
    const js = leer('js/barra.js');
    const lineas = COLA_DE_LA_BARRA.split('\n').map((linea) => linea.trim()).filter(Boolean);
    for (const linea of lineas) {
      expect(js, `barra.js no tiene: ${linea}`).toContain(linea);
    }
  });

  it('muestra los 20 mas viejos pero cuenta todos los pendientes', async () => {
    const respuesta = await ejecutar<{ pendientes: { id: string }[]; totalPendientes: { id: string }[] }>(
      COLA_DE_LA_BARRA,
      {},
      barista()
    );

    expect(respuesta.errors).toBeUndefined();
    expect(respuesta.data?.pendientes).toHaveLength(20);
    expect(respuesta.data?.totalPendientes).toHaveLength(25);
    // En orden de llegada: los que no se ven son los más nuevos.
    const ids = respuesta.data?.pendientes.map((p) => Number(p.id)) ?? [];
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });

  it('avisa cuando hay mas pedidos de los que se ven', () => {
    const js = leer('js/barra.js');
    expect(js).toContain('totalPendientes');
    expect(js).toContain('totalEnPreparacion');
    expect(js).toContain('Se muestran los');
  });
});
