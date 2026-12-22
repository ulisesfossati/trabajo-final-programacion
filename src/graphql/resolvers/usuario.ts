import { number, z } from 'zod';
import { requiereRol } from '../permisos';
import { errorDeEntrada, noEncontrado, sinPermiso } from '../errores';
import * as usuarios from '../../services/usuarios.service';
import type { Resolvers } from '../tipos.generados';

const esquemaId = z.string().regex(/^\d+$/, 'ID de usuario inválido.');
const esquemaPassword = z.string().trim().min(6, 'La contraseña debe tener al menos 6 caracteres.');

/** Usuario: usuarios, cambiarRol y cambiarContrasena. */
export const resolversDeUsuario: Resolvers = {
    Query: {
        usuarios: async (_parent, args, ctx) => {
        requiereRol(ctx, 'admin');
        const limite = Math.min(Math.max(args.limit ?? 20, 1), 50);
        const lista = await usuarios.listar();
        return lista.slice(0, limite).map((u) => ({
            id: Number(u.id),
            username: u.username,
            nombre: u.nombre ?? null,
            rol: u.rol,
        }));
        },
    },

    Usuario: {
    usuario: (u) => u.username,
    },

    Mutation: {
        cambiarRol: async (_parent, args, ctx) => {
            requiereRol(ctx, 'admin');

            const parsedId = esquemaId.safeParse(args.usuarioId);
            if (!parsedId.success) {
                throw errorDeEntrada('ID de usuario inválido.');
            }

            const idObjetivo = Number(parsedId.data);
            if (idObjetivo === ctx.usuario!.id) {
                throw sinPermiso();
            }

            const actualizado = await usuarios.actualizar(String(idObjetivo), { rol: args.rol });
            if (!actualizado) {
                throw noEncontrado('El usuario indicado no existe.');
            }

            return {
                id: Number(actualizado.id),
                username: actualizado.username,
                nombre: actualizado.nombre ?? null,
                rol: actualizado.rol,
            };
        },

        cambiarContrasena: async (_parent, args, ctx) => {
        const usuario = requiereRol(ctx, 'admin');

        const parsed = esquemaPassword.safeParse(args.nueva);
        if (!parsed.success) {
            throw errorDeEntrada('La contraseña debe tener al menos 6 caracteres.');
        }

        await usuarios.cambiarPassword(usuario.id, parsed.data);
        return true;
        },
    },
};