import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import * as usuarios from '../../src/services/usuarios.service';
import { CLAVE_DE_PRUEBA, contextoConCookies, crearUsuarioConClave } from '../graphql/ayudas-sesion';
import { codigoDe, ejecutar } from '../graphql/ayudas-pedidos';

/** specs/026: alias por operación y límite de intentos (incluye la falla 12 del TP4). */

const LOGIN = 'mutation L($u: String!, $c: String!) { login(usuario: $u, contrasena: $c) { id } }';
const alias = (n: number) => Array.from({ length: n }, (_, i) => `a${i}: __typename`).join(' ');

const intentar = (u: string, c = 'mala') => ejecutar(LOGIN, { u, c }, contextoConCookies().contexto);

async function codigos(u: string, veces: number): Promise<unknown[]> {
  const salida: unknown[] = [];
  for (let i = 0; i < veces; i++) salida.push(codigoDe(await intentar(u)));
  return salida;
}

beforeAll(async () => {
  await sembrar();
}, 60_000);

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await resetear();
});

afterAll(async () => {
  await db.cerrar();
});

describe('#26: abuso de alias y fuerza bruta', () => {
  it('CA-1: rechaza 6 alias con GRAPHQL_VALIDATION_FAILED y no ejecuta nada', async () => {
    const res = await ejecutar(`{ ${alias(5)} p: productos { id } }`, {}, contextoConCookies().contexto);
    expect(codigoDe(res)).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(res.errors?.[0].message).toBe('La operación supera el máximo de 5 alias.');
    expect(res.data).toBeUndefined();
  });

  it('CA-2: acepta 5 alias', async () => {
    const res = await ejecutar(`{ ${alias(5)} }`, {}, contextoConCookies().contexto);
    expect(res.errors).toBeUndefined();
  });

  it('CA-3: cuenta los alias escondidos en fragmentos', async () => {
    const res = await ejecutar(
      `{ ...A ...B } fragment A on Query { ${alias(3)} } fragment B on Query { x: __typename y: __typename z: __typename }`,
      {},
      contextoConCookies().contexto
    );
    expect(codigoDe(res)).toBe('GRAPHQL_VALIDATION_FAILED');
  });

  it('CA-4: el sexto intento fallido, repartido en varias peticiones, da TOO_MANY_REQUESTS', async () => {
    const tres = 'a: login(usuario: "nadie", contrasena: "x") { id }';
    for (let peticion = 0; peticion < 2; peticion++) {
      // Un login por alias; como login es no nulo, se corta en el primer error.
      const res = await ejecutar(`mutation { ${tres} }`, {}, contextoConCookies().contexto);
      expect(codigoDe(res)).toBe('UNAUTHENTICATED');
    }
    expect(await codigos('nadie', 4)).toEqual([
      'UNAUTHENTICATED',
      'UNAUTHENTICATED',
      'UNAUTHENTICATED',
      'TOO_MANY_REQUESTS',
    ]);
  });

  it('CA-5: con la cuenta bloqueada tampoco entra la contraseña correcta', async () => {
    await crearUsuarioConClave('bloqueada', CLAVE_DE_PRUEBA);
    await codigos('bloqueada', 5);
    expect(codigoDe(await intentar('BLOQUEADA'))).toBe('TOO_MANY_REQUESTS');
    expect(codigoDe(await intentar('bloqueada', CLAVE_DE_PRUEBA))).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-6: los logins correctos no cuentan', async () => {
    await crearUsuarioConClave('habitual', CLAVE_DE_PRUEBA);
    for (let i = 0; i < 7; i++) expect((await intentar('habitual', CLAVE_DE_PRUEBA)).errors).toBeUndefined();
  }, 30_000);

  it('CA-7: 20 fallos desde una IP bloquean otras cuentas', async () => {
    for (let i = 0; i < 20; i++) await intentar(`cuenta${i}`);
    expect(codigoDe(await intentar('otra'))).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-8: de 8 intentos simultáneos sólo 5 comprueban la contraseña', async () => {
    const espia = vi.spyOn(usuarios, 'autenticar');
    await Promise.all(Array.from({ length: 8 }, () => intentar('paralela')));
    expect(espia).toHaveBeenCalledTimes(5);
  });

  it('CA-9: a los 15 minutos se desbloquea', async () => {
    await codigos('espera', 5);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 15 * 60 * 1000 + 1);
    expect(codigoDe(await intentar('espera'))).toBe('UNAUTHENTICATED');
  });
});
