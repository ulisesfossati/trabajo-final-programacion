import * as pedidos from '../../services/pedidos.service';
import { validar } from '../errores';
import type { Resolvers } from '../tipos.generados';
import { esquemaLimite } from './pedido';

/**
 * Mesa. `Pedido.mesa` está en pedido.ts: index.ts junta campo por campo sólo
 * Query y Mutation, y un segundo `Pedido` acá pisaría al primero.
 */
export const resolversDeMesa: Resolvers = {
  Mesa: {
    pedidos: (mesa, { estado, limit }) => {
      const limite = validar(esquemaLimite, limit ?? 20);
      return pedidos.listarDeMesa(mesa.id, { estado, limite });
    },
  },
};
