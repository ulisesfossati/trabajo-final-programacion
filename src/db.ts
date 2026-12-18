import fs from 'fs';
import path from 'path';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import config from './config';

let contadorConsultas = 0;

/** Reinicia el contador de consultas SQL ejecutadas mediante `query()`. */
export function reiniciarContadorConsultas(): void {
  contadorConsultas = 0;
}

/** Devuelve cuántas consultas SQL se ejecutaron desde el último reinicio. */
export function obtenerCantidadConsultas(): number {
  return contadorConsultas;
}

interface ClientePGlite {
  query: <T>(text: string, params?: unknown[]) => Promise<{ rows: T[]; affectedRows?: number }>;
  exec: (sql: string) => Promise<unknown>;
  close: () => Promise<void>;
}

let pglitePromise: Promise<ClientePGlite> | null = null;
const usarPGlite = process.env.NODE_ENV === 'test' && !process.env.DB_HOST;

async function obtenerPGlite(): Promise<ClientePGlite> {
  if (!pglitePromise) {
    pglitePromise = (async () => {
      const { PGlite } = await import('@electric-sql/pglite');
      const dbMem = new PGlite() as unknown as ClientePGlite;
      const rutaEsquema = path.join(__dirname, '..', 'docker', 'initdb', '01-esquema.sql');
      const sqlEsquema = fs.readFileSync(rutaEsquema, 'utf8');
      await dbMem.exec(sqlEsquema);
      return dbMem;
    })();
  }
  return pglitePromise;
}

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  console.error('[db] error inesperado en el pool:', err.message);
});

/**
 * Cierra la conexión activa (pool de PostgreSQL o instancia PGlite en test).
 */
export async function cerrar(): Promise<void> {
  if (usarPGlite && pglitePromise) {
    const dbMem = await pglitePromise;
    await dbMem.close();
    pglitePromise = null;
    return;
  }
  await pool.end();
}

/**
 * Ejecuta una consulta y devuelve el resultado con la forma de `pg`.
 * En `NODE_ENV=test` utiliza PGlite en memoria (sin requerir Docker).
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  contadorConsultas += 1;

  if (usarPGlite) {
    const dbMem = await obtenerPGlite();
    const res = await dbMem.query<T>(text, params);
    return {
      rows: res.rows,
      rowCount: res.affectedRows ?? res.rows.length,
      command: '',
      oid: 0,
      fields: [],
    };
  }

  return pool.query<T>(text, params);
}