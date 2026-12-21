import { z } from 'zod';
import { requiereRol } from '../permisos';
import { errorDeEntrada } from '../errores';
import * as reportes from '../../services/reportes.service';
import type { Resolvers } from '../tipos.generados';

const fechaRegex = /^\d{4}-\d{2}-\d{2}$/;
const esquemaFecha = z
    .string()
    .regex(fechaRegex, 'Las fechas deben tener un formato válido (YYYY-MM-DD).')
    .optional();

/** reportePorOrigen y resumenDeVentas. */
export const resolversDeReporte: Resolvers = {
    Query: {
        reportePorOrigen: async (_parent, args, ctx) => {
        requiereRol(ctx, 'admin');

        const d = esquemaFecha.safeParse(args.desde ?? undefined);
        const h = esquemaFecha.safeParse(args.hasta ?? undefined);

        if (!d.success || !h.success) {
            throw errorDeEntrada('Las fechas deben tener un formato válido (YYYY-MM-DD).');
        }

        return reportes.reportePorOrigen(d.data, h.data);
        },
    },
};