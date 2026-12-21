import { beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { crearSesion, sesiones } from '../../src/middleware/sesion';
import { resetear, sembrar } from '../../src/services/entorno-test.service';
import { ejecutar, codigoDe } from './ayudas-pedidos';
import { CLAVE_DE_PRUEBA, contextoConCookies, crearUsuarioConClave, LOGIN, LOGOUT, YO } from './ayudas-sesion';

interface DatosLogin {
  login: { id: string; usuario: string; nombre: string | null; rol: string };
}
interface DatosYo {
  yo: { id: string; usuario: string; nombre: string | null; rol: string } | null;
}
interface DatosLogout {
  logout: boolean;
}

const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.';
const HTML = '<img src=x onerror=alert(1)>';

beforeAll(async () => {
  await resetear();
  await sembrar();
  await crearUsuarioConClave('sesion_prueba', CLAVE_DE_PRUEBA, 'barista');
}, 60_000);

describe('F8: login', () => {
  it('CA-1: login correcto devuelve el usuario y deja la cookie sid', async () => {
    const { contexto, cookie } = contextoConCookies();

    const res = await ejecutar<DatosLogin>(LOGIN, { usuario: 'sesion_prueba', contrasena: CLAVE_DE_PRUEBA }, contexto);

    expect(res.errors).toBeUndefined();
    expect(res.data?.login).toMatchObject({ usuario: 'sesion_prueba', nombre: 'Usuario de prueba', rol: 'BARISTA' });
    expect(cookie).toHaveBeenCalledTimes(1);
    const [nombre, valor, opciones] = cookie.mock.calls[0];
    expect(nombre).toBe('sid');
    expect(sesiones.has(valor)).toBe(true);
    expect(opciones).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
  });

  it('CA-2: usuario inexistente da UNAUTHENTICATED', async () => {
    const { contexto, cookie } = contextoConCookies();
    const antes = sesiones.size;

    const res = await ejecutar<DatosLogin>(LOGIN, { usuario: 'no_existe', contrasena: CLAVE_DE_PRUEBA }, contexto);

    expect(codigoDe(res)).toBe('UNAUTHENTICATED');
    expect(res.errors?.[0].message).toBe(MENSAJE_CREDENCIALES);
    expect(cookie).not.toHaveBeenCalled();
    expect(sesiones.size).toBe(antes);
  });

  it('CA-3: contrasena mala da el mismo codigo y el mismo mensaje', async () => {
    const inexistente = await ejecutar<DatosLogin>(
      LOGIN,
      { usuario: 'no_existe', contrasena: 'Clave-equivocada-1' },
      contextoConCookies().contexto
    );
    const { contexto, cookie } = contextoConCookies();

    const mala = await ejecutar<DatosLogin>(LOGIN, { usuario: 'sesion_prueba', contrasena: 'Clave-equivocada-1' }, contexto);

    expect(codigoDe(mala)).toBe('UNAUTHENTICATED');
    expect(mala.errors?.[0].message).toBe(MENSAJE_CREDENCIALES);
    expect(mala.errors?.[0].message).toBe(inexistente.errors?.[0].message);
    expect(codigoDe(mala)).toBe(codigoDe(inexistente));
    expect(cookie).not.toHaveBeenCalled();
  });

  it('CA-4: el mensaje de error no repite lo que escribio el usuario', async () => {
    const conUsuario = await ejecutar<DatosLogin>(
      LOGIN,
      { usuario: HTML, contrasena: CLAVE_DE_PRUEBA },
      contextoConCookies().contexto
    );
    const conContrasena = await ejecutar<DatosLogin>(
      LOGIN,
      { usuario: 'sesion_prueba', contrasena: HTML },
      contextoConCookies().contexto
    );

    for (const res of [conUsuario, conContrasena]) {
      expect(codigoDe(res)).toBe('UNAUTHENTICATED');
      expect(JSON.stringify(res.errors)).not.toContain('<img');
      expect(JSON.stringify(res.errors)).not.toContain('onerror');
    }
  });

  it('CA-5: usuario o contrasena vacios dan BAD_USER_INPUT sin consultar la base', async () => {
    for (const variables of [
      { usuario: '', contrasena: CLAVE_DE_PRUEBA },
      { usuario: 'sesion_prueba', contrasena: '' },
    ]) {
      const { contexto, cookie } = contextoConCookies();
      db.reiniciarContadorConsultas();

      const res = await ejecutar<DatosLogin>(LOGIN, variables, contexto);

      expect(codigoDe(res)).toBe('BAD_USER_INPUT');
      expect(res.errors?.[0].message).toBe('Falta usuario o contraseña.');
      expect(db.obtenerCantidadConsultas()).toBe(0);
      expect(cookie).not.toHaveBeenCalled();
    }
  });

  it('CA-6: usuario de mas de 50 o contrasena de mas de 128 caracteres dan BAD_USER_INPUT', async () => {
    for (const variables of [
      { usuario: 'a'.repeat(51), contrasena: CLAVE_DE_PRUEBA },
      { usuario: 'sesion_prueba', contrasena: 'b'.repeat(129) },
    ]) {
      const { contexto, cookie } = contextoConCookies();
      db.reiniciarContadorConsultas();

      const res = await ejecutar<DatosLogin>(LOGIN, variables, contexto);

      expect(codigoDe(res)).toBe('BAD_USER_INPUT');
      expect(res.errors?.[0].message).toBe('El usuario o la contraseña son demasiado largos.');
      expect(db.obtenerCantidadConsultas()).toBe(0);
      expect(cookie).not.toHaveBeenCalled();
    }
  });
});

describe('F8: yo', () => {
  it('CA-8: con sesion devuelve el usuario de la sesion', async () => {
    const { contexto } = contextoConCookies({ id: 3, username: 'barista', rol: 'barista', nombre: 'Barista' });

    const res = await ejecutar<DatosYo>(YO, {}, contexto);

    expect(res.errors).toBeUndefined();
    expect(res.data?.yo).toEqual({ id: '3', usuario: 'barista', nombre: 'Barista', rol: 'BARISTA' });
  });

  it('CA-9: sin sesion devuelve null y no un error', async () => {
    const res = await ejecutar<DatosYo>(YO, {}, contextoConCookies(null).contexto);

    expect(res.errors).toBeUndefined();
    expect(res.data).toEqual({ yo: null });
  });
});

describe('F8: logout', () => {
  it('CA-10: con sesion devuelve true, borra la sesion del servidor y limpia la cookie', async () => {
    const usuario = { id: 3, username: 'barista', rol: 'barista' as const, nombre: 'Barista' };
    const previa = contextoConCookies();
    const id = crearSesion(previa.contexto.req, previa.contexto.res, usuario);
    const { contexto, clearCookie } = contextoConCookies(usuario, `sid=${id}`);
    expect(sesiones.has(id)).toBe(true);

    const res = await ejecutar<DatosLogout>(LOGOUT, {}, contexto);

    expect(res.errors).toBeUndefined();
    expect(res.data).toEqual({ logout: true });
    expect(sesiones.has(id)).toBe(false);
    expect(clearCookie).toHaveBeenCalledWith('sid', expect.objectContaining({ path: '/' }));
  });

  it('CA-11: sin sesion tambien devuelve true', async () => {
    const res = await ejecutar<DatosLogout>(LOGOUT, {}, contextoConCookies(null).contexto);

    expect(res.errors).toBeUndefined();
    expect(res.data).toEqual({ logout: true });
  });
});
