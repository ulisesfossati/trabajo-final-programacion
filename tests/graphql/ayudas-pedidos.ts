import type { GraphQLFormattedError } from 'graphql';

import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearServidor } from '../../src/graphql/servidor';

/** Un servidor por archivo de test, con el esquema de test (resetear y sembrar). */
export const servidor = crearServidor('test');

export interface Respuesta<Datos> {
  data?: Datos | null;
  errors?: readonly GraphQLFormattedError[];
  status?: number;
}

/** Ejecuta una operación con executeOperation y devuelve data, errors y el estado HTTP. */
export async function ejecutar<Datos>(
  query: string,
  variables: Record<string, unknown>,
  contexto: Contexto
): Promise<Respuesta<Datos>> {
  const respuesta = await servidor.executeOperation<Datos>({ query, variables }, { contextValue: contexto });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  return {
    data: respuesta.body.singleResult.data,
    errors: respuesta.body.singleResult.errors,
    status: respuesta.http.status,
  };
}

/** El extensions.code del primer error, si hubo. */
export function codigoDe<Datos>(respuesta: Respuesta<Datos>): unknown {
  return respuesta.errors?.[0]?.extensions?.code;
}

/** Los tests no dependen de los ids: buscan el producto por nombre. */
export async function idDeProducto(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [nombre]);
  if (!rows[0]) throw new Error(`El producto "${nombre}" no está en el catálogo.`);
  return String(rows[0].id);
}

export async function idDeMesa(numero: number): Promise<number> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM mesas WHERE numero = $1', [numero]);
  if (!rows[0]) throw new Error(`La mesa ${numero} no existe.`);
  return rows[0].id;
}

export async function contarPedidos(): Promise<number> {
  const { rows } = await db.query<{ cantidad: string }>('SELECT count(*) AS cantidad FROM pedidos');
  return Number(rows[0].cantidad);
}

/** Un producto dado de baja, para probar que no se puede pedir. */
export async function productoDadoDeBaja(): Promise<string> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, precio_base, descripcion, activo)
     VALUES ('Producto dado de baja (test)', 'pasteleria', 1000, 'Sólo para tests.', false)
     ON CONFLICT (nombre) DO UPDATE SET activo = false
     RETURNING id`
  );
  return String(rows[0].id);
}

export const ESPRESSO_MEDIANO_COLOMBIA = 'Espresso Mediano Colombia';
export const MUFFIN = 'Muffin de chocolate';
