import { validar } from '../errores';
import { requiereRol } from '../permisos';
import type { Resolvers } from '../tipos.generados';
import { esquemaLimite } from './pedido';

/**
 * Mesa. `Pedido.mesa` está en pedido.ts: index.ts junta campo por campo sólo
 * Query y Mutation, y un segundo `Pedido` acá pisaría al primero.
 */
export const resolversDeMesa: Resolvers = {
  Mesa: {
    pedidos: async (mesa, { estado, limit }, ctx) => {
      requiereRol(ctx, 'barista', 'mozo', 'admin');
      const limite = validar(esquemaLimite, limit ?? 20);
      // El loader trae hasta 50 por mesa para todas las mesas juntas; cada una recorta a su limit.
      const deLaMesa = await ctx.loaders.pedidosDeMesa.load({ mesaId: mesa.id, estado });
      return deLaMesa.slice(0, limite);
    },
  },
};