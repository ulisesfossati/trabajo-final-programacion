import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CATALOGO, calcularPrecio } from '../../src/catalogo';
import { crearServidor } from '../../src/graphql/servidor';
import * as catalogo from '../../src/services/catalogo.service';
import type { Producto, ProductoConPrecio } from '../../src/tipos';
import { anonimo } from '../graphql/ayudas';

vi.mock('../../src/db', () => ({ query: vi.fn(), pool: {} }));

// El servicio devuelve la fila tal como la declara el mapper de codegen, sin
// un precio ya calculado: el precio tiene que salir del campo Producto.precio.
vi.mock('../../src/services/catalogo.service', () => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  variedades: vi.fn(),
}));

// Por defecto hace el cálculo real; CA-6 la reemplaza por un valor conocido.
vi.mock('../../src/catalogo', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/catalogo')>();
  return { ...original, calcularPrecio: vi.fn(original.calcularPrecio) };
});

let real: typeof import('../../src/catalogo');

/** Filas del catálogo inicial como las devuelve `pg`: las columnas NUMERIC llegan como texto. */
const FILAS: Producto[] = CATALOGO.map((p, i) => ({
  ...p,
  id: i + 1,
  activo: true,
  precio_base: Number(p.precio_base).toFixed(2),
  precio_por_gramo: Number(p.precio_por_gramo).toFixed(2),
}));

const servidor = crearServidor('test');

beforeAll(async () => {
  real = await vi.importActual<typeof import('../../src/catalogo')>('../../src/catalogo');
  await servidor.start();
});

afterAll(async () => {
  await servidor.stop();
});

beforeEach(() => {
  vi.mocked(calcularPrecio).mockReset().mockImplementation(real.calcularPrecio);
  // Las filas no traen precio a propósito; el tipo del servicio dice lo contrario.
  // Como el servicio real, corta en `limite`: el resolver no recorta nada.
  vi.mocked(catalogo.listar).mockImplementation(
    async (filtros) => FILAS.slice(0, filtros?.limite) as ProductoConPrecio[]
  );
  vi.mocked(catalogo.obtener).mockImplementation(
    async (id) => (FILAS.find((f) => String(f.id) === String(id)) ?? null) as ProductoConPrecio | null
  );
});

async function consultar<Datos>(query: string): Promise<Datos> {
  const respuesta = await servidor.executeOperation({ query }, { contextValue: anonimo() });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  expect(respuesta.body.singleResult.errors).toBeUndefined();
  return respuesta.body.singleResult.data as Datos;
}

describe('Producto.precio', () => {
  it('CA-3: el precio de cada producto sale de calcularPrecio', async () => {
    const { productos } = await consultar<{ productos: { id: string; precio: number }[] }>(
      '{ productos(limit: 50) { id precio } }'
    );

    expect(productos).toHaveLength(FILAS.length);
    for (const fila of FILAS) {
      const producto = productos.find((p) => p.id === String(fila.id));
      expect(producto?.precio).toBe(real.calcularPrecio(fila));
    }
    expect(productos.find((p) => p.id === '5')?.precio).toBe(7360);
  });

  it('CA-6: el resolver delega en calcularPrecio', async () => {
    vi.mocked(calcularPrecio).mockReturnValue(12345);

    const datos = await consultar<{ productos: { precio: number }[]; producto: { precio: number } | null }>(
      '{ productos(limit: 3) { precio } producto(id: "5") { precio } }'
    );

    expect(datos.productos.map((p) => p.precio)).toEqual([12345, 12345, 12345]);
    expect(datos.producto?.precio).toBe(12345);
    expect(calcularPrecio).toHaveBeenCalledWith(expect.objectContaining({ id: 5, precio_base: '2500.00' }));
  });
});
