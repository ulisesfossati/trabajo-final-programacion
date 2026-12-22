import { z } from 'zod';
import * as comentarios from '../../services/comentarios.service';
import { errorDeEntrada, noEncontrado, validar } from '../errores';
import { requiereRol, requiereSesion } from '../permisos';
import type { Resolvers } from '../tipos.generados';

const esquemaId = z.string().regex(/^\d+$/, 'ID de reseña inválido.');

const MAX_TEXTO = 500;
const MENSAJE_TEXTO = `El texto debe tener entre 1 y ${MAX_TEXTO} caracteres.`;
const MENSAJE_PUNTAJE = 'El puntaje debe ser un entero de 1 a 5.';
const MENSAJE_LIMITE = 'El límite debe estar entre 1 y 50.';

/** Mensajes fijos, sin el nombre del campo ni el valor: nada de lo escrito vuelve en el error. */
export const esquemaResena = z.object({
  texto: z
    .string({ error: MENSAJE_TEXTO })
    .max(MAX_TEXTO, { error: MENSAJE_TEXTO })
    .refine((t) => t.trim().length > 0, { error: MENSAJE_TEXTO }),
  puntaje: z.number({ error: MENSAJE_PUNTAJE }).int({ error: MENSAJE_PUNTAJE }).min(1, { error: MENSAJE_PUNTAJE }).max(5, { error: MENSAJE_PUNTAJE }),
});

const esquemaLimite = z.number({ error: MENSAJE_LIMITE }).int({ error: MENSAJE_LIMITE }).min(1, { error: MENSAJE_LIMITE }).max(50, { error: MENSAJE_LIMITE });

/** Resena: resenas, crearResena y eliminarResena. */
export const resolversDeResena: Resolvers = {
    // Los resolvers devuelven la fila de comentarios (codegen.ts mapea Resena a
    // Comentario); acá se traduce a los campos del esquema.
    Resena: {
        id: (c) => String(c.id),
        autor: (c) => c.autor ?? '',
        texto: (c) => c.texto ?? '',
        puntaje: (c) => Number(c.calificacion),
        creadaEn: (c) => (c.creado_en instanceof Date ? c.creado_en.toISOString() : String(c.creado_en)),
    },
    Query: {
        resenas: async (_raiz, args) => {
            const limite = validar(esquemaLimite, args.limit ?? 20);
            return comentarios.listar(limite);
        },
    },
    Mutation: {
        crearResena: async (_raiz, args, ctx) => {
            const usuario = requiereSesion(ctx);
            const datos = validar(esquemaResena, { texto: args.texto, puntaje: args.puntaje });
            const creada = await comentarios.crear({
                autor: usuario.nombre ?? usuario.username,
                texto: datos.texto,
                calificacion: datos.puntaje,
            });
            return creada;
        },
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