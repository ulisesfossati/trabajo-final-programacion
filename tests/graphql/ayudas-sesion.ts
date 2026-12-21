import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { vi } from 'vitest';

import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearLoaders } from '../../src/graphql/loaders';
import { RONDAS_BCRYPT } from '../../src/services/usuarios.service';
import type { Rol, UsuarioSesion } from '../../src/tipos';

/**
 * Ayudas de los tests de sesión (specs/008-sesion).
 */

/** Crea (o pisa) un usuario de prueba con una contraseña conocida. Lo borra `resetear()`. */
export async function crearUsuarioConClave(username: string, clave: string, rol: Rol = 'cliente'): Promise<void> {
  const hash = await bcrypt.hash(clave, RONDAS_BCRYPT);
  await db.query(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
    [username, hash, rol, 'Usuario de prueba']
  );
}

/** Un contexto cuya `res` anota las cookies que el resolver pide poner o borrar. */
export function contextoConCookies(usuario: UsuarioSesion | null = null, cookieDeLaPeticion?: string) {
  const cookie = vi.fn();
  const clearCookie = vi.fn();
  const contexto: Contexto = {
    usuario,
    loaders: crearLoaders(),
    req: { headers: cookieDeLaPeticion ? { cookie: cookieDeLaPeticion } : {} } as Request,
    res: { cookie, clearCookie } as unknown as Response,
  };
  return { contexto, cookie, clearCookie };
}

export const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }
`;

export const YO = `query Yo { yo { id usuario nombre rol } }`;

export const LOGOUT = `mutation Logout { logout }`;

export const CLAVE_DE_PRUEBA = 'Clave-de-prueba-2026!';
