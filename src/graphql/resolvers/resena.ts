import { z } from 'zod';
import * as comentarios from '../../services/comentarios.service';
import { errorDeEntrada, noEncontrado } from '../errores';
import { requiereRol } from '../permisos';
import type { Resolvers } from '../tipos.generados';

const esquemaId = z.string().regex(/^\d+$/, 'ID de reseña inválido.');

/** Resena: resenas, crearResena y eliminarResena. */
export const resolversDeResena: Resolvers = {
    Mutation: {
        eliminarResena: async (_raiz, { id }, ctx) => {
        requiereRol(ctx, 'admin');
        if (!esquemaId.safeParse(id).success) {
            throw errorDeEntrada('ID de reseña inválido.');
        }
        const eliminada = await comentarios.eliminar(id);
        if (!eliminada) {
            throw noEncontrado('Reseña no encontrada.');
        }
        return {
            id: String(eliminada.id),
            autor: eliminada.autor,
            texto: eliminada.texto,
            puntaje: Number(eliminada.calificacion),
            creadaEn:
            eliminada.creado_en instanceof Date
                ? eliminada.creado_en.toISOString()
                : String(eliminada.creado_en),
        };
        },
    },
};