import type { Rol, UsuarioSesion } from '../tipos';
import type { Contexto } from './contexto';
import { noAutenticado, sinPermiso } from './errores';

type ConUsuario = Pick<Contexto, 'usuario'>;

export function requiereSesion(ctx: ConUsuario): UsuarioSesion {
  if (!ctx.usuario) throw noAutenticado();
  return ctx.usuario;
}

export function requiereRol(ctx: ConUsuario, ...roles: Rol[]): UsuarioSesion {
  const usuario = requiereSesion(ctx);
  if (!roles.includes(usuario.rol)) throw sinPermiso();
  return usuario;
}
