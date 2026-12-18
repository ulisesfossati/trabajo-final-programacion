import { z } from 'zod';

import * as pedidos from '../../services/pedidos.service';
import { errorDeEntrada, noEncontrado, validar } from '../errores';
import { requiereRol } from '../permisos';
import type { Resolvers } from '../tipos.generados';

const MAX_ITEMS = 20;
const MAX_CANTIDAD = 20;

const MENSAJE_MESA = 'La mesa no es válida.';
const MENSAJE_ITEMS = `El pedido debe tener entre 1 y ${MAX_ITEMS} ítems.`;
const MENSAJE_PRODUCTO = 'Uno de los productos del pedido no existe.';
const MENSAJE_CANTIDAD = `La cantidad debe estar entre 1 y ${MAX_CANTIDAD}.`;

/** Una mesa del salón por su id; ausente o null es para retirar. */
const esquemaMesaId = z
  .number({ error: MENSAJE_MESA })
  .int({ error: MENSAJE_MESA })
  .positive({ error: MENSAJE_MESA })
  .nullish();

/**
 * Entrada de crearPedido. Los mensajes son fijos: nunca repiten lo que mandó
 * el cliente (fallas 5 y 7 del TP4).
 */
export const esquemaNuevoPedido = z.object({
  mesaId: esquemaMesaId,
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

/** `limit` de las listas de pedidos: 20 por defecto, 50 como máximo (falla 28). */
export const esquemaLimite = z
  .number({ error: 'El límite debe estar entre 1 y 50.' })
  .int({ error: 'El límite debe estar entre 1 y 50.' })
  .min(1, { error: 'El límite debe estar entre 1 y 50.' })
  .max(50, { error: 'El límite debe estar entre 1 y 50.' });

/** La base devuelve NUMERIC como texto ("17220.00"); la API habla en pesos enteros. */
function pesos(valor: number | string): number {
  return Math.round(Number(valor));
}

/** Pedido e ItemPedido: pedido, pedidos, crearPedido y cambiarEstadoPedido. */
export const resolversDePedido: Resolvers = {
  Query: {
    // Público: el cliente sigue su pedido sin login. Un id inválido es un pedido que no existe.
    pedido: (_padre, { id }) => pedidos.obtener(id),

    pedidos: (_padre, { mesaId, estado, limit }, ctx) => {
      requiereRol(ctx, 'barista', 'mozo', 'admin');
      // Cada argumento por separado: así el mensaje no lleva el nombre del campo.
      return pedidos.listarCola({
        mesaId: validar(esquemaMesaId, mesaId),
        estado,
        limite: validar(esquemaLimite, limit ?? 20),
      });
    },
  },

  Pedido: {
    // null: el pedido es para retirar en la barra.
    mesa: (pedido, _args, ctx) => (pedido.mesa_id === null ? null : ctx.loaders.mesaPorId.load(pedido.mesa_id)),
    items: (pedido, _args, ctx) => ctx.loaders.itemsPorPedido.load(pedido.id),
    total: (pedido) => pesos(pedido.total),
    creadoEn: (pedido) => new Date(pedido.creado_en).toISOString(),
  },

  ItemPedido: {
    producto: async (item, _args, ctx) => {
      const producto = await ctx.loaders.productoPorId.load(item.producto_id);
      // La clave foránea garantiza que exista: si falta, es un error interno.
      if (!producto) throw new Error('Ítem sin producto.');
      return producto;
    },
    subtotal: (item) => pesos(item.precio_unitario) * item.cantidad,
  },

  Mutation: {
    // Sin control de rol: el sitio no tiene login y cualquiera puede pedir.
    crearPedido: async (_padre, { input }) => {
      const datos = validar(esquemaNuevoPedido, input);
      const resultado = await pedidos.crearEnMesa(datos);
      if ('falta' in resultado) {
        throw errorDeEntrada(resultado.falta === 'mesa' ? 'La mesa no existe.' : MENSAJE_PRODUCTO);
      }
      return resultado.pedido;
    },

    cambiarEstadoPedido: async (_padre, { id, estado }, ctx) => {
      // El rol va primero: a quien no tiene permiso no se le dice si el pedido existe.
      requiereRol(ctx, 'barista', 'admin');
      const resultado = await pedidos.avanzarEstado(id, estado);
      if ('error' in resultado) {
        throw resultado.error === 'no-existe'
          ? noEncontrado('El pedido no existe.')
          : errorDeEntrada('El pedido no puede pasar a ese estado.');
      }
      return resultado.pedido;
    },
  },
};
