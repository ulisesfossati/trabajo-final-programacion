import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { Mesa, Pedido, PedidoConItems, PedidoItem, Producto } from '../tipos';
import { entero, errorDeValidacion, texto } from '../validacion';

/** Topes de un pedido: lo que una mesa puede pedir de verdad. */
const MAX_ITEMS = 30;
const MAX_CANTIDAD = 50;
/** Mayor id que entra en una columna INTEGER de PostgreSQL. */
const MAX_ID = 2147483647;

/** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la petición. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de pedidos.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Validación de entrada débil o insuficiente (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * No se valida nada de lo que llega en el cuerpo de la petición:
 *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
 *    cero, un número decimal o un texto.
 *  - No hay un máximo de items ni de cantidad (DoS / facturas absurdas).
 *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
 *  - Si el productoId no existe, la excepción sube y se filtra el stack.
 *
 * La corrección es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
 * de cada campo en el servidor, usando listas blancas.
 * -----------------------------------------------------------------------------
 */

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */
export async function crear(datos: NuevoPedido): Promise<PedidoConItems | null> {
  // Los tipos de `NuevoPedido` no alcanzan: el cuerpo llega como `any` y en
  // ejecución puede traer cualquier cosa, así que cada campo se valida acá.
  const mesa = texto(datos.mesa, 'La mesa', 1, 10);
  const cliente = texto(datos.cliente, 'El nombre', 2, 40);
  const items: unknown = datos.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
    throw errorDeValidacion(`El pedido tiene que tener entre 1 y ${MAX_ITEMS} productos.`);
  }

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of items) {
    const productoId = entero(item?.productoId, 'El producto', 1, MAX_ID);
    const cantidad = entero(item?.cantidad, 'La cantidad', 1, MAX_CANTIDAD);
    const producto = await buscarProducto(productoId);
    if (!producto) throw errorDeValidacion('Uno de los productos del pedido no existe.');
    filas.push({
      productoId: producto.id,
      cantidad,
      precioUnitario: calcularPrecio(producto),
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'abierto', $3)
     RETURNING *`,
    [mesa, cliente, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

/** Un renglón de un pedido de GraphQL, ya validado por el resolver. */
export interface ItemNuevo {
  productoId: string;
  cantidad: number;
}

/** Pedido de GraphQL, ya validado por el resolver: `mesaId` ausente o null es para retirar. */
export interface PedidoNuevo {
  mesaId?: number | null;
  items: ItemNuevo[];
}

/** El servicio no arma errores de GraphQL: avisa qué faltó y el resolver arma el error. */
export type ResultadoCrear = { pedido: Pedido } | { falta: 'mesa' | 'producto' };

/** Busca una mesa por id. */
export async function obtenerMesa(id: number): Promise<Mesa | null> {
  const { rows } = await db.query<Mesa>('SELECT * FROM mesas WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/**
 * Crea un pedido de GraphQL: para una mesa del salón o para retirar.
 * Si la mesa o algún producto (activo) no existe, no guarda nada.
 */
export async function crearEnMesa(datos: PedidoNuevo): Promise<ResultadoCrear> {
  const mesaId = datos.mesaId ?? null;
  if (mesaId !== null && !(await obtenerMesa(mesaId))) return { falta: 'mesa' };

  const ids = [...new Set(datos.items.map((item) => Number(item.productoId)))];
  const { rows: productos } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = ANY($1::int[]) AND activo = true',
    [ids]
  );
  const porId = new Map(productos.map((producto) => [producto.id, producto]));

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];
  for (const item of datos.items) {
    const producto = porId.get(Number(item.productoId));
    if (!producto) return { falta: 'producto' };
    filas.push({ productoId: producto.id, cantidad: item.cantidad, precioUnitario: calcularPrecio(producto) });
  }

  const total = filas.reduce((acc, fila) => acc + fila.precioUnitario * fila.cantidad, 0);

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa_id, estado, total)
     VALUES ($1, 'abierto', $2)
     RETURNING *`,
    [mesaId, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return { pedido };
}

/** Un id que no es un entero de la base es un pedido que no existe: no hace falta consultar. */
function esIdValido(id: Id): boolean {
  return /^\d{1,9}$/.test(String(id));
}

/** Devuelve la fila del pedido, o null si no existe o el id no es un número. */
export async function obtener(id: Id): Promise<Pedido | null> {
  if (!esIdValido(id)) return null;
  const { rows } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/** Los ítems de varios pedidos, en el orden en que se cargaron. */
export async function itemsDePedidos(idsDePedido: readonly number[]): Promise<PedidoItem[]> {
  const { rows } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = ANY($1::int[])
      ORDER BY pi.id`,
    [idsDePedido]
  );
  return rows;
}

export interface FiltrosDeMesa {
  estado?: string | null;
  limite: number;
}

/** Los pedidos de una mesa, los más nuevos primero. */
export async function listarDeMesa(mesaId: number, { estado, limite }: FiltrosDeMesa): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT * FROM pedidos
      WHERE mesa_id = $1 AND ($2::text IS NULL OR estado = $2)
      ORDER BY id DESC
      LIMIT $3`,
    [mesaId, estado ?? null, limite]
  );
  return rows;
}

/** El mayor `limit` de Mesa.pedidos: sin tope, una mesa con miles de pedidos los traería todos (falla 28). */
const MAX_PEDIDOS_POR_MESA = 50;

/** Los pedidos de varias mesas en una consulta: hasta 50 por mesa, los más nuevos primero. */
export async function deMesas(idsDeMesa: readonly number[], estado?: string | null): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT id, mesa, mesa_id, cliente, estado, total, creado_en
       FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY mesa_id ORDER BY id DESC) AS orden
               FROM pedidos
              WHERE mesa_id = ANY($1::int[]) AND ($2::text IS NULL OR estado = $2)) AS numerados
      WHERE orden <= $3
      ORDER BY mesa_id, id DESC`,
    [idsDeMesa, estado ?? null, MAX_PEDIDOS_POR_MESA]
  );
  return rows;
}

/**
 * Ciclo de un pedido, con los valores internos: a qué estados puede pasar cada
 * uno. Entregado y cancelado no salen a ningún lado.
 */
const TRANSICIONES: Record<string, readonly string[]> = {
  abierto: ['preparando', 'cancelado'],
  preparando: ['listo'],
  listo: ['entregado'],
};

/** Dice si un pedido puede pasar de un estado a otro. Función pura: no toca la base. */
export function puedeCambiarEstado(desde: string, hacia: string): boolean {
  return Object.hasOwn(TRANSICIONES, desde) && TRANSICIONES[desde].includes(hacia);
}

export interface FiltrosDeCola {
  mesaId?: number | null;
  estado?: string | null;
  limite: number;
}

/** La cola de la barra: en orden de llegada, el pedido más viejo primero. */
export async function listarCola({ mesaId, estado, limite }: FiltrosDeCola): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT * FROM pedidos
      WHERE ($1::int IS NULL OR mesa_id = $1)
        AND ($2::text IS NULL OR estado = $2)
      ORDER BY id
      LIMIT $3`,
    [mesaId ?? null, estado ?? null, limite]
  );
  return rows;
}

export type ResultadoCambio = { pedido: Pedido } | { error: 'no-existe' | 'transicion' };

/** Mueve un pedido al estado pedido, si su ciclo lo permite. */
export async function avanzarEstado(id: Id, hacia: string): Promise<ResultadoCambio> {
  const actual = await obtener(id);
  if (!actual) return { error: 'no-existe' };
  if (!puedeCambiarEstado(actual.estado, hacia)) return { error: 'transicion' };

  // Sólo cambia si nadie lo movió desde que se leyó: dos baristas no se pisan.
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 AND estado = $3 RETURNING *',
    [hacia, actual.id, actual.estado]
  );
  return rows[0] ? { pedido: rows[0] } : { error: 'transicion' };
}

/** Busca un producto por id (helper interno). */
async function buscarProducto(productoId: number): Promise<Producto> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0];
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: string): Promise<Pedido[]> {
  const { rows } = mesa
    ? await db.query<Pedido>('SELECT * FROM pedidos WHERE mesa = $1 ORDER BY id DESC', [mesa])
    : await db.query<Pedido>('SELECT * FROM pedidos ORDER BY id DESC');
  return rows;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Cambia el estado de un pedido. */
export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] || null;
}
