import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { anonimo, cliente } from './ayudas';
import { codigoDe, ejecutar } from './ayudas-pedidos';

const RESENAS = 'query Resenas($limit: Int) { resenas(limit: $limit) { id autor texto puntaje creadaEn } }';
const CREAR = 'mutation CrearResena($texto: String!, $puntaje: Int!) { crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje } }';

async function cuantas(): Promise<number> {
  const { rows } = await db.query<{ n: string }>('SELECT count(*) AS n FROM comentarios');
  return Number(rows[0].n);
}

beforeAll(async () => {
  await sembrar();
}, 60_000);
beforeEach(async () => {
  await resetear();
});
afterAll(async () => {
  await db.cerrar();
});

describe('F7: reseñas', () => {
  it('CA-4: resenas es pública y trae la más nueva primero', async () => {
    await ejecutar(CREAR, { texto: 'primera', puntaje: 4 }, cliente());
    await ejecutar(CREAR, { texto: 'segunda', puntaje: 5 }, cliente());
    const res = await ejecutar<{ resenas: { texto: string }[] }>(RESENAS, {}, anonimo());
    expect(res.errors).toBeUndefined();
    expect(res.data?.resenas.map((r) => r.texto)).toEqual(['segunda', 'primera']);
  });

  it('CA-5: limit fuera de 1 a 50 da BAD_USER_INPUT', async () => {
    for (const limit of [0, 51, -3]) {
      expect(codigoDe(await ejecutar(RESENAS, { limit }, anonimo()))).toBe('BAD_USER_INPUT');
    }
  });

  it('CA-6: sin sesión crearResena da UNAUTHENTICATED y no guarda', async () => {
    const res = await ejecutar(CREAR, { texto: 'hola', puntaje: 5 }, anonimo());
    expect(codigoDe(res)).toBe('UNAUTHENTICATED');
    expect(await cuantas()).toBe(0);
  });

  it('CA-7: guarda el texto tal cual y el autor es el usuario de la sesión', async () => {
    const texto = '<script>alert(1)</script>';
    const res = await ejecutar<{ crearResena: { autor: string; texto: string; puntaje: number } }>(
      CREAR,
      { texto, puntaje: 5 },
      cliente()
    );
    expect(res.errors).toBeUndefined();
    expect(res.data?.crearResena).toMatchObject({ autor: 'Cliente', texto, puntaje: 5 });
  });

  it('CA-8: una entrada inválida da BAD_USER_INPUT sin repetir lo escrito y no guarda', async () => {
    const res = await ejecutar(CREAR, { texto: '   ', puntaje: 9 }, cliente());
    expect(codigoDe(res)).toBe('BAD_USER_INPUT');
    expect(await cuantas()).toBe(0);
    const peligrosa = await ejecutar(CREAR, { texto: '<img src=x onerror=alert(1)>', puntaje: 0 }, cliente());
    expect(JSON.stringify(peligrosa.errors)).not.toContain('onerror');
  });

  it('CA-9: un texto de 501 caracteres no se guarda', async () => {
    const res = await ejecutar(CREAR, { texto: 'a'.repeat(501), puntaje: 3 }, cliente());
    expect(codigoDe(res)).toBe('BAD_USER_INPUT');
    expect(await cuantas()).toBe(0);
  });
});
