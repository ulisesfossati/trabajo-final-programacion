import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  demasiadosIntentos,
  errorDeEntrada,
  noAutenticado,
  noEncontrado,
  sinPermiso,
  validar,
} from '../../src/graphql/errores';

const esquemaDeItem = z.object({
  cantidad: z.number().int().min(1),
  nota: z.string().trim().max(5),
});

function errorDe(accion: () => unknown): GraphQLError {
  try {
    accion();
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
  throw new Error('Se esperaba un GraphQLError y no se lanzó nada.');
}

describe('validar', () => {
  it('CA-10: un error de Zod es BAD_USER_INPUT y no repite el valor recibido', () => {
    const error = errorDe(() =>
      validar(esquemaDeItem, { cantidad: '<img src=x onerror=alert(1)>', nota: 'valor-recibido-largo' })
    );
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).not.toContain('<img');
    expect(error.message).not.toContain('valor-recibido-largo');
  });

  it('CA-10: el mensaje esta en castellano y nombra cada campo', () => {
    const error = errorDe(() => validar(esquemaDeItem, { cantidad: 0, nota: 'demasiado largo' }));
    expect(error.message).toContain('cantidad');
    expect(error.message).toContain('nota');
    expect(error.message).not.toMatch(/invalid|expected|received|too (big|small)/i);
  });

  it('CA-11: con una entrada valida devuelve los datos ya validados', () => {
    const datos = validar(esquemaDeItem, { cantidad: 2, nota: '  hola ' });
    expect(datos).toEqual({ cantidad: 2, nota: 'hola' });
  });
});

describe('helpers de errores', () => {
  it.each([
    ['errorDeEntrada', errorDeEntrada('La cantidad no es válida.'), 'BAD_USER_INPUT'],
    ['noEncontrado', noEncontrado(), 'NOT_FOUND'],
    ['noAutenticado', noAutenticado(), 'UNAUTHENTICATED'],
    ['sinPermiso', sinPermiso(), 'FORBIDDEN'],
    ['demasiadosIntentos', demasiadosIntentos(), 'TOO_MANY_REQUESTS'],
  ])('CA-12: %s devuelve un GraphQLError con su codigo', (_nombre, error, codigo) => {
    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.extensions.code).toBe(codigo);
    expect(error.message).not.toBe('');
  });
});
