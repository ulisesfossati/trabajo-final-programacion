import { z } from 'zod';
import { requiereRol } from '../permisos';
import { errorDeEntrada, noEncontrado, sinPermiso } from '../errores';
import * as usuarios from '../../services/usuarios.service';
import type { Resolvers } from '../tipos.generados';

const esquemaId = z.string().regex(/^\d+$/, 'ID de usuario inválido.');

/** Usuario: usuarios, cambiarRol y cambiarContrasena. */
export const resolversDeUsuario: Resolvers = {
    Query: {
        usuarios: async (_parent, args, ctx) => {
        requiereRol(ctx, 'admin');
        const limite = Math.min(Math.max(args.limit ?? 20, 1), 50);
        const lista = await usuarios.listar();
        return lista.slice(0, limite).map((u) => ({
            id: String(u.id),
            usuario: u.username,
            nombre: u.nombre ?? null,
            rol: u.rol,
        }));
        },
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
            id: String(actualizado.id),
            usuario: actualizado.username,
            nombre: actualizado.nombre ?? null,
            rol: actualizado.rol,
        };
        },
    },
};