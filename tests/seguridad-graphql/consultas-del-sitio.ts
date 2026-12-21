import { buildSchema, type GraphQLSchema } from 'graphql';

import { leerEsquema } from '../../src/graphql/servidor';

/**
 * Las operaciones reales del front que tienen que pasar los límites de
 * profundidad y de costo. Si cambian en barra.js o en app.js, se cambian acá.
 */

export const COLA_DE_LA_BARRA = `
  query ColaDeLaBarra {
    pendientes: pedidos(estado: PENDIENTE, limit: 20) { ...PedidoDeLaBarra }
    enPreparacion: pedidos(estado: EN_PREPARACION, limit: 20) { ...PedidoDeLaBarra }
    totalPendientes: pedidos(estado: PENDIENTE, limit: 50) { id }
    totalEnPreparacion: pedidos(estado: EN_PREPARACION, limit: 50) { id }
  }

  fragment PedidoDeLaBarra on Pedido {
    id
    estado
    creadoEn
    mesa { numero }
    items { cantidad producto { nombre } }
  }
`;

export const MENU_DEL_SITIO = `
  query MenuDelSitio($filtro: FiltroProductos) {
    productos(filtro: $filtro, limit: 50) {
      id
      nombre
      tipo
      descripcion
      tamanio
      precio
      variedad { nombre }
    }
  }
`;

/** El esquema sin resolvers, para validar documentos sin levantar el servidor. */
export function esquemaParaValidar(): GraphQLSchema {
  return buildSchema(leerEsquema('test').join('\n'));
}
