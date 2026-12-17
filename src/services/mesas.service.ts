import * as db from '../db';
import type { Mesa } from '../tipos';

/** Varias mesas por id. */
export async function obtenerVarias(ids: readonly number[]): Promise<Mesa[]> {
  const { rows } = await db.query<Mesa>('SELECT * FROM mesas WHERE id = ANY($1::int[])', [ids]);
  return rows;
}
