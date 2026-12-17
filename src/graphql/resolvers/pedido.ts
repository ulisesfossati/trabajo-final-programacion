import { z } from 'zod';

import type { Resolvers } from '../tipos.generados';

const MAX_ITEMS = 20;
const MAX_CANTIDAD = 20;

const MENSAJE_MESA = 'La mesa no es válida.';
const MENSAJE_ITEMS = `El pedido debe tener entre 1 y ${MAX_ITEMS} ítems.`;
const MENSAJE_PRODUCTO = 'Uno de los productos del pedido no existe.';
const MENSAJE_CANTIDAD = `La cantidad debe estar entre 1 y ${MAX_CANTIDAD}.`;

/**
 * Entrada de crearPedido. Los mensajes son fijos: nunca repiten lo que mandó
 * el cliente (fallas 5 y 7 del TP4).
 */
export const esquemaNuevoPedido = z.object({
  mesaId: z.number({ error: MENSAJE_MESA }).int({ error: MENSAJE_MESA }).positive({ error: MENSAJE_MESA }).nullish(),
  items: z
    .array(
      z.object({
        // Un ID de GraphQL llega como texto: sólo se aceptan dígitos.
        productoId: z.string({ error: MENSAJE_PRODUCTO }).regex(/^\d{1,9}$/, { error: MENSAJE_PRODUCTO }),
        cantidad: z
          .number({ error: MENSAJE_CANTIDAD })
          .int({ error: MENSAJE_CANTIDAD })
          .min(1, { error: MENSAJE_CANTIDAD })
          .max(MAX_CANTIDAD, { error: MENSAJE_CANTIDAD }),
      }),
      { error: MENSAJE_ITEMS }
    )
    .min(1, { error: MENSAJE_ITEMS })
    .max(MAX_ITEMS, { error: MENSAJE_ITEMS }),
});

/** Pedido e ItemPedido: pedido, pedidos, crearPedido y cambiarEstadoPedido. */
export const resolversDePedido: Resolvers = {};
