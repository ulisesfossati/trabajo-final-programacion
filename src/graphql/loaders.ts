import DataLoader from 'dataloader';

import * as catalogo from '../services/catalogo.service';
import * as mesas from '../services/mesas.service';
import * as pedidos from '../services/pedidos.service';
import type { Pedido } from '../tipos';

/** Los pedidos de una mesa, con el filtro de estado de Mesa.pedidos. */
export interface ClaveDeMesa {
  mesaId: number;
  estado?: string | null;
}

/** DataLoader exige una respuesta por clave y en su orden; la base no garantiza ninguno de los dos. */
function unoPorClave<F>(claves: readonly number[], filas: F[], claveDe: (fila: F) => unknown): (F | null)[] {
  const porClave = new Map(filas.map((fila) => [claveDe(fila), fila]));
  return claves.map((clave) => porClave.get(clave) ?? null);
}

function listaPorClave<F>(claves: readonly number[], filas: F[], claveDe: (fila: F) => unknown): F[][] {
  const porClave = new Map<unknown, F[]>(claves.map((clave) => [clave, []]));
  for (const fila of filas) porClave.get(claveDe(fila))?.push(fila);
  return claves.map((clave) => porClave.get(clave) ?? []);
}

const textoDeClave = ({ mesaId, estado }: ClaveDeMesa): string => `${mesaId}:${estado ?? ''}`;

/** Se llama una vez por petición: un DataLoader no comparte caché entre usuarios. */
export function crearLoaders() {
  return {
    productoPorId: new DataLoader(async (ids: readonly number[]) =>
      unoPorClave(ids, await catalogo.obtenerVarios(ids), (producto) => producto.id)
    ),

    itemsPorPedido: new DataLoader(async (ids: readonly number[]) =>
      listaPorClave(ids, await pedidos.itemsDePedidos(ids), (item) => item.pedido_id)
    ),

    mesaPorId: new DataLoader(async (ids: readonly number[]) =>
      unoPorClave(ids, await mesas.obtenerVarias(ids), (mesa) => mesa.id)
    ),

    // Una consulta por cada estado distinto del lote: el filtro va en el WHERE.
    pedidosDeMesa: new DataLoader(
      async (claves: readonly ClaveDeMesa[]) => {
        const mesasPorEstado = new Map<string | null, number[]>();
        for (const { mesaId, estado } of claves) {
          const ids = mesasPorEstado.get(estado ?? null) ?? [];
          mesasPorEstado.set(estado ?? null, [...ids, mesaId]);
        }

        const resultado = new Map<string, Pedido[]>();
        await Promise.all(
          [...mesasPorEstado].map(async ([estado, ids]) => {
            const grupos = listaPorClave(ids, await pedidos.deMesas(ids, estado), (pedido) => pedido.mesa_id);
            ids.forEach((mesaId, i) => resultado.set(textoDeClave({ mesaId, estado }), grupos[i]));
          })
        );
        return claves.map((clave) => resultado.get(textoDeClave(clave)) ?? []);
      },
      { cacheKeyFn: textoDeClave }
    ),
  };
}

export type Loaders = ReturnType<typeof crearLoaders>;
