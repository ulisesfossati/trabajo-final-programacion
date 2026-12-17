import { ENUMS } from '../enums';
import type { Resolvers } from '../tipos.generados';
import { resolversDeAdministracion } from './administracion';
import { resolversDeEntornoTest } from './entorno-test';
import { resolversDeMesa } from './mesa';
import { resolversDePedido } from './pedido';
import { resolversDeProducto } from './producto';
import { resolversDeReporte } from './reporte';
import { resolversDeResena } from './resena';
import { resolversDeSesion } from './sesion';
import { resolversDeUsuario } from './usuario';

const POR_TIPO: Resolvers[] = [
  resolversDeProducto,
  resolversDePedido,
  resolversDeMesa,
  resolversDeSesion,
  resolversDeResena,
  resolversDeUsuario,
  resolversDeReporte,
  resolversDeAdministracion,
];

/** Query y Mutation se reparten entre varios archivos: se juntan campo por campo. */
function unir(partes: Resolvers[]): Resolvers {
  return partes.reduce<Resolvers>(
    (total, parte) => ({
      ...total,
      ...parte,
      Query: { ...total.Query, ...parte.Query },
      Mutation: { ...total.Mutation, ...parte.Mutation },
    }),
    {}
  );
}

export function armarResolvers(entorno = process.env.NODE_ENV): Resolvers {
  // Fuera de test, resetear y sembrar no existen en el esquema ni en el mapa.
  const partes = entorno === 'test' ? [...POR_TIPO, resolversDeEntornoTest] : POR_TIPO;
  return { ...unir(partes), ...ENUMS };
}
