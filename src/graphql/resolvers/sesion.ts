import { z } from 'zod';

import { crearSesion, destruirSesion } from '../../middleware/sesion';
import { anotarIntento } from '../../services/intentos-login.service';
import * as usuarios from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import { demasiadosIntentos, noAutenticado, validar } from '../errores';
import type { Resolvers } from '../tipos.generados';

const MAX_USUARIO = 50;
const MAX_CONTRASENA = 128;

const MENSAJE_FALTA = 'Falta usuario o contraseña.';
const MENSAJE_LARGO = 'El usuario o la contraseña son demasiado largos.';
/** Un solo mensaje para usuario inexistente y contraseña mala: no dice qué cuentas existen (falla 17). */
const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.';

/**
 * Un esquema por argumento: así el mensaje no lleva el nombre del campo y
 * nunca repite lo que escribió quien llama (fallas 5 y 7 del TP4).
 */
const esquemaUsuario = z
  .string({ error: MENSAJE_FALTA })
  .min(1, { error: MENSAJE_FALTA })
  .max(MAX_USUARIO, { error: MENSAJE_LARGO });

const esquemaContrasena = z
  .string({ error: MENSAJE_FALTA })
  .min(1, { error: MENSAJE_FALTA })
  .max(MAX_CONTRASENA, { error: MENSAJE_LARGO });

/** Lo que devuelve el esquema: `usuario` en lugar de `username`, y nunca la contraseña ni su hash. */
function aUsuario(sesion: UsuarioSesion): UsuarioSesion & { usuario: string } {
  return { id: sesion.id, username: sesion.username, rol: sesion.rol, nombre: sesion.nombre, usuario: sesion.username };
}

/**
 * login, logout y yo. La sesión es la misma del TP4 (middleware/sesion.ts):
 * identificador aleatorio, vencimiento y cookie con sus banderas.
 */
export const resolversDeSesion: Resolvers = {
  Query: {
    // Sin sesión no es un error: el front lo usa para decidir qué pantalla mostrar.
    yo: (_padre, _args, ctx) => (ctx.usuario ? aUsuario(ctx.usuario) : null),
  },

  Mutation: {
    login: async (_padre, args, ctx) => {
      const usuario = validar(esquemaUsuario, args.usuario);
      const contrasena = validar(esquemaContrasena, args.contrasena);

      const acertado = anotarIntento(ctx.req.ip ?? 'desconocida', usuario);
      if (!acertado) throw demasiadosIntentos();

      const encontrado = await usuarios.autenticar(usuario, contrasena);
      if (!encontrado) throw noAutenticado(MENSAJE_CREDENCIALES);
      acertado();

      const sesion: UsuarioSesion = {
        id: encontrado.id,
        username: encontrado.username,
        rol: encontrado.rol,
        nombre: encontrado.nombre,
      };
      crearSesion(ctx.req, ctx.res, sesion);
      return aUsuario(sesion);
    },

    // Idempotente: cerrar una sesión que no existe tampoco es un error.
    logout: (_padre, _args, ctx) => {
      destruirSesion(ctx.req);
      ctx.res.clearCookie('sid', { path: '/' });
      return true;
    },
  },
};
