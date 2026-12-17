import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { DatosProducto, Producto, ProductoConPrecio } from '../tipos';

/** Filtros del menú, tal como llegan en la query string o ya validados por GraphQL. */
export interface FiltrosCatalogo {
  tipo?: string;
  variedad?: string;
  q?: string;
  precioMax?: number;
  limite?: number;
}

/** Datos que manda el panel de administración al crear o editar. */
export type DatosProductoEntrada = Partial<DatosProducto> & { activo?: boolean };

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de catálogo.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * Los filtros del catálogo (tipo, variedad, búsqueda) se concatenan en el
 * texto SQL. Un valor con comillas rompe la consulta y permite modificar su
 * lógica: ampliar el conjunto de resultados, leer otras tablas mediante UNION
 * o incluso borrar datos.
 *
 * Corrección: consultas parametrizadas con $1, $2, ... y listas blancas
 * (validar que `tipo` sea uno de los valores conocidos antes de usarlo).
 * -----------------------------------------------------------------------------
 */

/** Lista productos aplicando los filtros del menú. */
export async function listar(filtros: FiltrosCatalogo = {}): Promise<ProductoConPrecio[]> {
  const { tipo, variedad, q, precioMax, limite } = filtros;

  const valores: unknown[] = [];
  let sql = 'SELECT * FROM productos WHERE activo = true';
  if (tipo) {
    valores.push(tipo);
    sql += ` AND tipo = $${valores.length}`;
  }
  if (variedad) {
    valores.push(variedad);
    sql += ` AND variedad = $${valores.length}`;
  }
  if (q) {
    // Sin escapar, un "%" o un "_" en la búsqueda traería todo el catálogo.
    valores.push(`%${String(q).replace(/[\\%_]/g, '\\$&')}%`);
    sql += ` AND (nombre ILIKE $${valores.length} ESCAPE '\\' OR descripcion ILIKE $${valores.length} ESCAPE '\\')`;
  }
  sql += ' ORDER BY tipo, variedad NULLS FIRST, id';

  const { rows } = await db.query<Producto>(sql, valores);

  // El precio máximo se aplica sobre calcularPrecio(): la fórmula no se repite en el SQL.
  const productos = rows
    .map((p) => ({ ...p, precio: calcularPrecio(p) }))
    .filter((p) => precioMax === undefined || p.precio <= precioMax);
  return limite === undefined ? productos : productos.slice(0, limite);
}

/** Obtiene un producto por id. */
export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
  // Un id que no es entero haría fallar la consulta con un 500: es un producto que no existe.
  if (!/^\d{1,9}$/.test(String(id))) return null;
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [id]);
  if (!rows[0]) return null;
  return { ...rows[0], precio: calcularPrecio(rows[0]) };
}

/** Varios productos por id, también los dados de baja: un pedido viejo muestra lo que se pidió. */
export async function obtenerVarios(ids: readonly number[]): Promise<Producto[]> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = ANY($1::int[])', [ids]);
  return rows;
}

/** Crea un producto nuevo. */
export async function crear(datos: DatosProductoEntrada): Promise<Producto> {
  const { rows } = await db.query<Producto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || '',
    ]
  );
  return rows[0];
}

/** Actualiza un producto. */
export async function actualizar(id: Id, datos: DatosProductoEntrada): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    `UPDATE productos
        SET nombre = $1, tipo = $2, variedad = $3, tamano = $4, gramos = $5,
            precio_base = $6, precio_por_gramo = $7, descripcion = $8, activo = $9
      WHERE id = $10
      RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || '',
      datos.activo !== false,
      id,
    ]
  );
  return rows[0] || null;
}

/** Elimina (desactiva) un producto. */
export async function eliminar(id: Id): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    'UPDATE productos SET activo = false WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}

/** Lista las variedades disponibles en el catálogo. */
export async function variedades(): Promise<string[]> {
  const { rows } = await db.query<{ variedad: string }>(
    "SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad"
  );
  return rows.map((r) => r.variedad);
}
