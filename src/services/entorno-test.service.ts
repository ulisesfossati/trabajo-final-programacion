import { CATALOGO } from '../catalogo';
import * as db from '../db';
import { olvidarIntentos } from './intentos-login.service';
import { inicializarBase, USUARIOS_INICIALES } from '../inicializar';
import { sesiones } from '../middleware/sesion';

/**
 * Deja la base con los datos iniciales para los E2E. El catálogo y los
 * usuarios iniciales no se borran, así sus ids no cambian entre tests.
 */
export async function resetear(): Promise<boolean> {
  // pedido_items tiene ON DELETE CASCADE: los ítems se van con su pedido.
  await db.query('DELETE FROM pedidos');
  await db.query('DELETE FROM comentarios');
  await db.query('DELETE FROM productos WHERE NOT (nombre = ANY($1))', [CATALOGO.map((p) => p.nombre)]);
  await db.query('DELETE FROM usuarios WHERE NOT (username = ANY($1))', [
    USUARIOS_INICIALES.map((u) => u.username),
  ]);
  sesiones.clear();
  olvidarIntentos();
  return true;
}

/** No pisa los cambios hechos sobre los productos o usuarios iniciales. */
export async function sembrar(): Promise<boolean> {
  await inicializarBase();
  return true;
}
