import { z } from 'zod';
import { requiereRol } from '../permisos';
import { errorDeEntrada } from '../errores';
import * as reportes from '../../services/reportes.service';
import * as catalogo from '../../services/catalogo.service';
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

        resumenDeVentas: async (_parent, _args, ctx) => {
        requiereRol(ctx, 'admin');

        const [fact, ticket, masVend, porTipo] = await Promise.all([
            reportes.facturacion(),
            reportes.ticketPromedio(),
            reportes.masVendido(),
            reportes.cantidadVendidaPorTipo(),
        ]);

        let masVendido = null;
        if (masVend) {
            const prod = await catalogo.obtener(masVend.id);
            if (prod) {
            masVendido = {
                producto: prod,
                unidades: Number(masVend.unidades),
            };
            }
        }

        const unidadesPorTipo = Object.entries(porTipo).map(([tipo, unidades]) => ({
            tipo: tipo as 'expreso' | 'filtrado' | 'pasteleria',
            unidades: Number(unidades),
        }));

        return {
            facturado: Number(fact.facturado),
            pedidos: Number(fact.pedidos),
            ticketPromedio: Math.round(Number(ticket.promedio)),
            masVendido,
            unidadesPorTipo,
        };
        },
    },
};