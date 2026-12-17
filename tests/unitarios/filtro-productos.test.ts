import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { validar } from '../../src/graphql/errores';
import { esquemaDeProductos } from '../../src/graphql/resolvers/producto';

/** El error que lanza `validar` con la entrada dada, o `null` si la acepta. */
function errorCon(entrada: unknown): GraphQLError | null {
  try {
    validar(esquemaDeProductos, entrada);
    return null;
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
}

function esperarRechazo(entrada: unknown, mensaje: string): void {
  const error = errorCon(entrada);
  expect(error).not.toBeNull();
  expect(error?.extensions.code).toBe('BAD_USER_INPUT');
  expect(error?.message).toContain(mensaje);
}

describe('validación del filtro de productos', () => {
  it('CA-11: rechaza un texto vacio o de mas de 60 caracteres', () => {
    const mensaje = 'El texto de búsqueda debe tener entre 1 y 60 caracteres.';
    esperarRechazo({ filtro: { texto: '' }, limit: 20 }, mensaje);
    esperarRechazo({ filtro: { texto: '    ' }, limit: 20 }, mensaje);
    esperarRechazo({ filtro: { texto: 'a'.repeat(61) }, limit: 20 }, mensaje);

    expect(errorCon({ filtro: { texto: 'a'.repeat(60) }, limit: 20 })).toBeNull();
    expect(validar(esquemaDeProductos, { filtro: { texto: '  muffin  ' }, limit: 20 }).filtro?.texto).toBe('muffin');
  });

  it('CA-12: rechaza un precio maximo negativo', () => {
    esperarRechazo({ filtro: { precioMax: -1 }, limit: 20 }, 'El precio máximo no puede ser negativo.');

    expect(errorCon({ filtro: { precioMax: 0 }, limit: 20 })).toBeNull();
  });

  it('CA-13: rechaza un origen vacio o de mas de 40 caracteres', () => {
    const mensaje = 'El origen debe tener entre 1 y 40 caracteres.';
    esperarRechazo({ filtro: { origen: '' }, limit: 20 }, mensaje);
    esperarRechazo({ filtro: { origen: '   ' }, limit: 20 }, mensaje);
    esperarRechazo({ filtro: { origen: 'b'.repeat(41) }, limit: 20 }, mensaje);

    expect(errorCon({ filtro: { origen: 'b'.repeat(40) }, limit: 20 })).toBeNull();
  });

  it('CA-14: rechaza un limite fuera de 1 a 50', () => {
    const mensaje = 'El límite debe estar entre 1 y 50.';
    esperarRechazo({ limit: 0 }, mensaje);
    esperarRechazo({ limit: -5 }, mensaje);
    esperarRechazo({ limit: 51 }, mensaje);

    expect(errorCon({ limit: 1 })).toBeNull();
    expect(errorCon({ filtro: null, limit: 50 })).toBeNull();
  });
});
