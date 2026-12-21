import type { GraphQLFormattedError } from 'graphql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CATALOGO, NOTAS_ORIGEN, calcularPrecio } from '../../src/catalogo';
import * as db from '../../src/db';
import { crearServidor } from '../../src/graphql/servidor';
import { sembrar } from '../../src/services/entorno-test.service';
import { anonimo } from './ayudas';

interface ProductoRespuesta {
  id: string;
  nombre: string;
  descripcion: string;
  tipo: string;
  tamanio: string | null;
  gramosCafe: number | null;
  variedad: { nombre: string; descripcion: string } | null;
  precio: number;
}

interface Resultado<Datos> {
  data: Datos | null;
  errors: readonly GraphQLFormattedError[] | undefined;
}

const CAMPOS = 'id nombre descripcion tipo tamanio gramosCafe variedad { nombre descripcion } precio';

const LISTAR = `query Listar($filtro: FiltroProductos, $limit: Int) {
  productos(filtro: $filtro, limit: $limit) { ${CAMPOS} }
}`;

const UNO = `query Uno($id: ID!) { producto(id: $id) { ${CAMPOS} } }`;

const servidor = crearServidor('test');

// Producto dado de baja que se crea para CA-8 y CA-17 y se borra al final:
// los tests del TP4 cuentan los productos de la base de desarrollo.
const NOMBRE_DE_BAJA = 'Budín de limón dado de baja';
let idDeBaja = '';

beforeAll(async () => {
  // Con la base en memoria (npm test sin Docker) el catálogo arranca vacío.
  await sembrar();
  await servidor.start();
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo)
     VALUES ($1, 'pasteleria', NULL, NULL, NULL, 1000, 0, $2, false)
     RETURNING id`,
    [NOMBRE_DE_BAJA, 'Ya no se vende.']
  );
  idDeBaja = String(rows[0].id);
});

afterAll(async () => {
  if (idDeBaja) await db.query('DELETE FROM productos WHERE id = $1', [idDeBaja]);
  await servidor.stop();
  await db.pool.end();
});

/** Ejecuta una operación como visitante sin sesión. */
async function consultar<Datos>(query: string, variables?: Record<string, unknown>): Promise<Resultado<Datos>> {
  const respuesta = await servidor.executeOperation({ query, variables }, { contextValue: anonimo() });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  const { data, errors } = respuesta.body.singleResult;
  return { data: (data ?? null) as Datos | null, errors };
}

async function listar(filtro?: Record<string, unknown>, limit?: number): Promise<ProductoRespuesta[]> {
  const { data, errors } = await consultar<{ productos: ProductoRespuesta[] }>(LISTAR, { filtro, limit });
  expect(errors).toBeUndefined();
  return data?.productos ?? [];
}

async function uno(id: string): Promise<Resultado<{ producto: ProductoRespuesta | null }>> {
  return consultar<{ producto: ProductoRespuesta | null }>(UNO, { id });
}

/** Nombres del catálogo inicial que cumplen una condición, en el orden del menú. */
function nombresDelCatalogo(cumple: (p: (typeof CATALOGO)[number]) => boolean): string[] {
  return CATALOGO.filter(cumple).map((p) => p.nombre);
}

describe('productos', () => {
  it('CA-1: sin filtro devuelve los 20 productos activos', async () => {
    const productos = await listar();

    expect(productos).toHaveLength(20);
    expect(productos.map((p) => p.id)).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1)));

    const mediano = productos.find((p) => p.nombre === 'Espresso Mediano Colombia');
    expect(mediano).toEqual({
      id: '5',
      nombre: 'Espresso Mediano Colombia',
      descripcion: `27 g de café Colombia. ${NOTAS_ORIGEN.Colombia}`,
      tipo: 'EXPRESO',
      tamanio: 'Mediano',
      gramosCafe: 27,
      variedad: { nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia },
      precio: 7360,
    });
  });

  it('CA-2: filtra por tipo', async () => {
    const productos = await listar({ tipo: 'PASTELERIA' });

    expect(productos.map((p) => p.nombre)).toEqual(['Muffin de chocolate', 'Porción de torta selva negra']);
    for (const p of productos) {
      expect(p.tipo).toBe('PASTELERIA');
      expect(p.variedad).toBeNull();
    }
  });

  it('CA-3: filtra por origen', async () => {
    const productos = await listar({ origen: 'Colombia' }, 50);

    expect(productos.map((p) => p.nombre)).toEqual(nombresDelCatalogo((p) => p.variedad === 'Colombia'));
    expect(productos).toHaveLength(6);
    for (const p of productos) {
      expect(p.variedad).toEqual({ nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia });
    }
  });

  it('CA-4: filtra por texto en el nombre y la descripcion', async () => {
    expect((await listar({ texto: 'muffin' })).map((p) => p.nombre)).toEqual(['Muffin de chocolate']);
    expect((await listar({ texto: 'MUFFIN' })).map((p) => p.nombre)).toEqual(['Muffin de chocolate']);
    // "chips" sólo aparece en la descripción del muffin.
    expect((await listar({ texto: 'chips de chocolate' })).map((p) => p.nombre)).toEqual(['Muffin de chocolate']);
  });

  it('CA-5: filtra por precio maximo', async () => {
    const productos = await listar({ precioMax: 3000 }, 50);
    const esperados = nombresDelCatalogo((p) => calcularPrecio(p) <= 3000);

    expect(esperados.length).toBeGreaterThan(0);
    expect(productos.map((p) => p.nombre)).toEqual(esperados);
    for (const p of productos) expect(p.precio).toBeLessThanOrEqual(3000);
  });

  it('CA-6: combina los filtros', async () => {
    const productos = await listar({ tipo: 'EXPRESO', origen: 'Brasil', precioMax: 6000 }, 50);
    const esperados = nombresDelCatalogo(
      (p) => p.tipo === 'espresso' && p.variedad === 'Brasil' && calcularPrecio(p) <= 6000
    );

    expect(esperados).toEqual(['Espresso Pocillo Brasil']);
    expect(productos.map((p) => p.nombre)).toEqual(esperados);
  });

  it('CA-7: un filtro sin coincidencias devuelve una lista vacia', async () => {
    expect(await listar({ origen: 'Marte' })).toEqual([]);
  });

  it('CA-8: un producto dado de baja no aparece', async () => {
    const todos = await listar(undefined, 50);
    expect(todos.map((p) => p.id)).not.toContain(idDeBaja);
    expect(await listar({ texto: NOMBRE_DE_BAJA })).toEqual([]);
  });

  it('CA-9: una inyeccion en el texto se busca como texto literal', async () => {
    expect(await listar({ texto: "' OR '1'='1" })).toEqual([]);
  });

  it('CA-10: los comodines se buscan como caracteres literales', async () => {
    expect(await listar({ texto: '%' })).toEqual([]);
    expect(await listar({ texto: '_' })).toEqual([]);
    expect(await listar({ texto: 'Muffin%' })).toEqual([]);
  });

  it('CA-15: el mensaje de error no repite la entrada', async () => {
    const entradas: Record<string, unknown>[] = [
      { filtro: { texto: `<script>alert(1)</script>${'x'.repeat(60)}` } },
      { filtro: { origen: `<img src=x onerror=alert(1)>${'y'.repeat(40)}` } },
      { filtro: { precioMax: -98765 } },
      { limit: 98765 },
    ];

    for (const variables of entradas) {
      const { data, errors } = await consultar<{ productos: ProductoRespuesta[] }>(LISTAR, variables);
      expect(data).toBeNull();
      expect(errors).toHaveLength(1);
      expect(errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');

      const mensaje = errors?.[0].message ?? '';
      expect(mensaje).not.toContain('<script>');
      expect(mensaje).not.toContain('<img');
      expect(mensaje).not.toContain('98765');
    }
  });

  it('CA-14: limit 5 devuelve a lo sumo 5 productos', async () => {
    const productos = await listar(undefined, 5);
    expect(productos.map((p) => p.id)).toEqual(['1', '2', '3', '4', '5']);
  });

  it('CA-19: el catalogo se puede consultar sin sesion', async () => {
    const { data, errors } = await consultar<{
      productos: { id: string }[];
      producto: { id: string } | null;
      variedades: { nombre: string }[];
    }>('{ productos(limit: 3) { id } producto(id: "19") { id } variedades { nombre } }');

    expect(errors).toBeUndefined();
    expect(data?.productos).toHaveLength(3);
    expect(data?.producto).toEqual({ id: '19' });
    expect(data?.variedades.length).toBeGreaterThan(0);
  });
});

describe('producto(id)', () => {
  it('CA-16: devuelve el producto por id', async () => {
    const { data, errors } = await uno('5');
    const enLaLista = (await listar(undefined, 50)).find((p) => p.id === '5');

    expect(errors).toBeUndefined();
    expect(data?.producto).not.toBeNull();
    expect(data?.producto).toEqual(enLaLista);
  });

  it('CA-17: devuelve null si el id no existe, no es un numero o esta dado de baja', async () => {
    // Control: con un id válido sí hay producto, así que el null de abajo
    // sale del resolver y no de que la consulta no esté resuelta.
    expect((await uno('19')).data?.producto?.nombre).toBe('Muffin de chocolate');

    for (const id of ['999999', 'abc', '1; DROP TABLE productos', idDeBaja]) {
      const { data, errors } = await uno(id);
      expect(errors).toBeUndefined();
      expect(data?.producto).toBeNull();
    }
  });
});

describe('variedades', () => {
  it('CA-18: devuelve las tres variedades con su descripcion', async () => {
    const { data, errors } = await consultar<{ variedades: { nombre: string; descripcion: string }[] }>(
      '{ variedades { nombre descripcion } }'
    );

    expect(errors).toBeUndefined();
    expect(data?.variedades).toEqual([
      { nombre: 'Brasil', descripcion: NOTAS_ORIGEN.Brasil },
      { nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia },
      { nombre: 'Etiopía', descripcion: NOTAS_ORIGEN['Etiopía'] },
    ]);
  });
});

describe('precio', () => {
  it('CA-1: el espresso mediano de colombia vale 7360', async () => {
    const { data, errors } = await uno('5');

    expect(errors).toBeUndefined();
    expect(data?.producto?.nombre).toBe('Espresso Mediano Colombia');
    expect(data?.producto?.precio).toBe(7360);
  });

  it('CA-2: la pasteleria vale su precio base', async () => {
    const { data, errors } = await uno('19');

    expect(errors).toBeUndefined();
    expect(data?.producto?.nombre).toBe('Muffin de chocolate');
    expect(data?.producto?.gramosCafe).toBeNull();
    expect(data?.producto?.precio).toBe(2500);
  });

  it('CA-5: el precio es un entero en pesos', async () => {
    const productos = await listar(undefined, 50);

    expect(productos).toHaveLength(20);
    for (const p of productos) {
      expect(typeof p.precio).toBe('number');
      expect(Number.isInteger(p.precio)).toBe(true);
    }
  });

  it('CA-4: el precio es el mismo en productos y en producto(id)', async () => {
    const productos = await listar(undefined, 50);

    for (const p of productos) {
      const { data, errors } = await uno(p.id);
      expect(errors).toBeUndefined();
      expect(data?.producto?.precio).toBe(p.precio);
    }
  });
});
