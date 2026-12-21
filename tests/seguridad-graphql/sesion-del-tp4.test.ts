import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { CLAVE_DE_PRUEBA, crearUsuarioConClave, LOGIN, LOGOUT, YO } from '../graphql/ayudas-sesion';

/**
 * La sesión del TP4 (fallas 1 y 13 a 17) y la de F8 por HTTP, de punta a
 * punta: la cookie no se puede probar con executeOperation.
 */

const USUARIO = 'sesion_http';
const INYECCION = "' OR '1'='1' --";

afterAll(async () => {
  await db.cerrar();
});

beforeAll(async () => {
  await resetear();
  await sembrar();
  await crearUsuarioConClave(USUARIO, CLAVE_DE_PRUEBA, 'barista');
}, 60_000);

function graphql(query: string, variables: Record<string, unknown> = {}, cookie?: string) {
  const peticion = request(app).post('/graphql').set('Content-Type', 'application/json');
  if (cookie) peticion.set('Cookie', cookie);
  return peticion.send(JSON.stringify({ query, variables }));
}

/** Las cabeceras Set-Cookie de la respuesta. */
function cookiesDe(res: request.Response): string[] {
  return (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
}

function cookieSid(res: request.Response): string {
  return cookiesDe(res).find((c) => c.startsWith('sid=')) ?? '';
}

function valorSid(res: request.Response): string {
  return cookieSid(res).split(';')[0].replace('sid=', '');
}

async function iniciarSesion(cookiePrevia?: string): Promise<request.Response> {
  return graphql(LOGIN, { usuario: USUARIO, contrasena: CLAVE_DE_PRUEBA }, cookiePrevia);
}

describe('F8 y fallas 13 a 17 del TP4: la sesión por HTTP', () => {
  it('CA-7: una inyeccion SQL en el login no abre ninguna sesion (falla 1)', async () => {
    const antes = sesiones.size;

    for (const variables of [
      { usuario: INYECCION, contrasena: INYECCION },
      { usuario: "admin' --", contrasena: 'cualquiera' },
      { usuario: USUARIO, contrasena: INYECCION },
    ]) {
      const res = await graphql(LOGIN, variables);

      expect(res.body.data).toBeNull();
      expect(res.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
      expect(res.body.errors[0].message).toBe('Usuario o contraseña incorrectos.');
      expect(cookiesDe(res)).toHaveLength(0);
    }
    expect(sesiones.size).toBe(antes);
  });

  it('CA-12: login, yo, logout y yo de nuevo: la sesion se borra del servidor (falla 16)', async () => {
    const login = await iniciarSesion();
    const sid = valorSid(login);
    expect(login.body.data.login.usuario).toBe(USUARIO);
    expect(sid).not.toBe('');

    const conSesion = await graphql(YO, {}, `sid=${sid}`);
    expect(conSesion.body.data.yo.usuario).toBe(USUARIO);

    const logout = await graphql(LOGOUT, {}, `sid=${sid}`);
    expect(logout.body.data.logout).toBe(true);
    expect(sesiones.has(sid)).toBe(false);

    const despues = await graphql(YO, {}, `sid=${sid}`);
    expect(despues.body.errors).toBeUndefined();
    expect(despues.body.data.yo).toBeNull();
  });

  it('CA-13: la cookie lleva HttpOnly, SameSite=Lax, Path y Max-Age, y Secure solo en produccion (falla 13)', async () => {
    const cookie = cookieSid(await iniciarSesion());

    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
    expect(cookie).toMatch(/;\s*Max-Age=\d+/i);
    if (process.env.NODE_ENV === 'production') {
      expect(cookie).toMatch(/;\s*Secure/i);
    } else {
      expect(cookie).not.toMatch(/;\s*Secure/i);
    }
  });

  it('CA-14: cada login tiene un identificador distinto y al iniciar sesion la cookie vieja deja de valer (falla 14)', async () => {
    const ids = [valorSid(await iniciarSesion()), valorSid(await iniciarSesion()), valorSid(await iniciarSesion())];

    expect(new Set(ids).size).toBe(3);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{64}$/);

    const vieja = valorSid(await iniciarSesion());
    const nueva = valorSid(await iniciarSesion(`sid=${vieja}`));

    expect(nueva).not.toBe(vieja);
    expect((await graphql(YO, {}, `sid=${vieja}`)).body.data.yo).toBeNull();
    expect((await graphql(YO, {}, `sid=${nueva}`)).body.data.yo.usuario).toBe(USUARIO);
  });

  it('CA-15: una sesion vencida devuelve null y se borra del servidor (falla 15)', async () => {
    const sid = valorSid(await iniciarSesion());
    const sesion = sesiones.get(sid);
    if (!sesion) throw new Error('La sesión recién creada no está en el almacén.');
    sesion.expiraEn = Date.now() - 1000;

    const res = await graphql(YO, {}, `sid=${sid}`);

    expect(res.body.data.yo).toBeNull();
    expect(sesiones.has(sid)).toBe(false);
  });

  it('CA-16: la respuesta del login no trae la contrasena ni su hash', async () => {
    const res = await iniciarSesion();
    const texto = JSON.stringify(res.body);

    expect(res.body.data.login.usuario).toBe(USUARIO);
    expect(texto).not.toMatch(/password|contrasena"|\$2[aby]\$/i);
    expect(texto).not.toContain(CLAVE_DE_PRUEBA);
  });
});
