import { buildSchema, GraphQLEnumType, type GraphQLSchema } from 'graphql';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { armarResolvers } from '../../src/graphql/resolvers';
import { crearServidor, leerEsquema } from '../../src/graphql/servidor';

// Con la base simulada, «no se toca la base» se comprueba contando las consultas.
vi.mock('../../src/db', () => ({ query: vi.fn(), pool: {} }));

const QUERIES = [
  'productos',
  'producto',
  'variedades',
  'pedido',
  'pedidos',
  'resenas',
  'reportePorOrigen',
  'resumenDeVentas',
  'usuarios',
  'yo',
];

const MUTACIONES = [
  'login',
  'logout',
  'crearPedido',
  'cambiarEstadoPedido',
  'crearResena',
  'eliminarResena',
  'cambiarRol',
  'cambiarContrasena',
  'crearProducto',
  'actualizarProducto',
  'eliminarProducto',
  'probarConexion',
];

function esquemaDe(entorno: string): GraphQLSchema {
  return buildSchema(leerEsquema(entorno).join('\n'));
}

function camposDe(esquema: GraphQLSchema, tipo: 'Query' | 'Mutation'): string[] {
  const raiz = tipo === 'Query' ? esquema.getQueryType() : esquema.getMutationType();
  return Object.keys(raiz?.getFields() ?? {});
}

beforeEach(() => {
  vi.mocked(db.query).mockClear();
});

describe('esquema de producción', () => {
  it('CA-2: el esquema tiene todas las operaciones', () => {
    const esquema = esquemaDe('production');
    expect(camposDe(esquema, 'Query')).toEqual(expect.arrayContaining(QUERIES));
    expect(camposDe(esquema, 'Mutation')).toEqual(expect.arrayContaining(MUTACIONES));
    expect(camposDe(esquema, 'Mutation')).not.toContain('resetear');
    expect(camposDe(esquema, 'Mutation')).not.toContain('sembrar');
  });
});

describe('enums', () => {
  it('CA-13: los enums se traducen a los valores internos', () => {
    const resolvers = armarResolvers('production');
    expect(resolvers.TipoProducto).toEqual({ EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' });
    expect(resolvers.Rol).toEqual({ ADMIN: 'admin', BARISTA: 'barista', MOZO: 'mozo', CLIENTE: 'cliente' });
    expect(resolvers.EstadoPedido).toEqual({
      PENDIENTE: 'abierto',
      EN_PREPARACION: 'preparando',
      LISTO: 'listo',
      ENTREGADO: 'entregado',
      CANCELADO: 'cancelado',
    });
  });

  it('CA-13: cada valor de enum del esquema tiene su traduccion', () => {
    const esquema = esquemaDe('production');
    const resolvers = armarResolvers('production');
    const traducciones: Record<string, object | undefined> = {
      TipoProducto: resolvers.TipoProducto,
      Rol: resolvers.Rol,
      EstadoPedido: resolvers.EstadoPedido,
    };
    const enums = Object.values(esquema.getTypeMap()).filter(
      (tipo): tipo is GraphQLEnumType => tipo instanceof GraphQLEnumType && !tipo.name.startsWith('__')
    );

    expect(enums.map((e) => e.name).sort()).toEqual(Object.keys(traducciones).sort());
    for (const tipo of enums) {
      const valores = tipo.getValues().map((v) => v.name).sort();
      expect(Object.keys(traducciones[tipo.name] ?? {}).sort()).toEqual(valores);
    }
  });
});

describe('entorno de test', () => {
  it('CA-14: con NODE_ENV=test existen resetear y sembrar', () => {
    expect(process.env.NODE_ENV).toBe('test');
    for (const esquema of [buildSchema(leerEsquema().join('\n')), esquemaDe('test')]) {
      expect(camposDe(esquema, 'Mutation')).toEqual(expect.arrayContaining(['resetear', 'sembrar']));
    }
    const mutaciones = armarResolvers('test').Mutation ?? {};
    expect(Object.keys(mutaciones)).toEqual(expect.arrayContaining(['resetear', 'sembrar']));
  });

  describe.each(['development', 'production'])('con NODE_ENV=%s', (entorno) => {
    const servidor = crearServidor(entorno);

    beforeAll(async () => {
      await servidor.start();
    });

    afterAll(async () => {
      await servidor.stop();
    });

    it.each(['resetear', 'sembrar'])('CA-15: fuera de test, %s no existe', async (mutacion) => {
      const respuesta = await servidor.executeOperation({ query: `mutation { ${mutacion} }` });

      if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
      const { errors } = respuesta.body.singleResult;
      expect(errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
      expect(db.query).not.toHaveBeenCalled();
      expect(Object.keys(armarResolvers(entorno).Mutation ?? {})).not.toContain(mutacion);
    });
  });
});
