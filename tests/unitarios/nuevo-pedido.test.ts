import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { validar } from '../../src/graphql/errores';
import { esquemaNuevoPedido } from '../../src/graphql/resolvers/pedido';

const ITEM = { productoId: '5', cantidad: 2 };

function errorAlValidar(entrada: unknown): GraphQLError {
  try {
    validar(esquemaNuevoPedido, entrada);
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
  throw new Error('Se esperaba un GraphQLError y la entrada pasó la validación.');
}

function conCantidad(cantidad: number) {
  return { mesaId: 4, items: [{ ...ITEM, cantidad }] };
}

describe('esquema de un pedido nuevo', () => {
  it('acepta el pedido del enunciado', () => {
    const pedido = validar(esquemaNuevoPedido, {
      mesaId: 4,
      items: [ITEM, { productoId: '19', cantidad: 1 }],
    });
    expect(pedido).toEqual({ mesaId: 4, items: [ITEM, { productoId: '19', cantidad: 1 }] });
  });

  it('CA-3: rechaza cantidad 0 con BAD_USER_INPUT', () => {
    const error = errorAlValidar(conCantidad(0));
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('La cantidad debe estar entre 1 y 20.');
  });

  it('CA-4: rechaza cantidad 21 con BAD_USER_INPUT', () => {
    const error = errorAlValidar(conCantidad(21));
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('La cantidad debe estar entre 1 y 20.');
  });

  it('CA-5: rechaza cantidad 1,5 con BAD_USER_INPUT', () => {
    const error = errorAlValidar(conCantidad(1.5));
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('La cantidad debe estar entre 1 y 20.');
  });

  it('CA-6: rechaza cantidad negativa con BAD_USER_INPUT', () => {
    const error = errorAlValidar(conCantidad(-5));
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('La cantidad debe estar entre 1 y 20.');
  });

  it('CA-7: rechaza una lista vacia con BAD_USER_INPUT', () => {
    const error = errorAlValidar({ mesaId: 4, items: [] });
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('El pedido debe tener entre 1 y 20 ítems.');
  });

  it('CA-8: rechaza 21 items con BAD_USER_INPUT', () => {
    const error = errorAlValidar({ mesaId: 4, items: Array.from({ length: 21 }, () => ITEM) });
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('El pedido debe tener entre 1 y 20 ítems.');
  });

  it('CA-8: acepta 20 items de 20 unidades', () => {
    const items = Array.from({ length: 20 }, () => ({ ...ITEM, cantidad: 20 }));
    expect(validar(esquemaNuevoPedido, { items }).items).toHaveLength(20);
  });

  it('CA-9: rechaza una mesa que no es un entero positivo', () => {
    for (const mesaId of [0, -1, 2.5]) {
      const error = errorAlValidar({ mesaId, items: [ITEM] });
      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toContain('La mesa no es válida.');
    }
  });

  it('CA-10: rechaza un producto que no es un numero', () => {
    const error = errorAlValidar({ items: [{ productoId: '1 OR 1=1', cantidad: 1 }] });
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toContain('Uno de los productos del pedido no existe.');
    expect(error.message).not.toContain('1 OR 1=1');
  });

  it('CA-14: la mesa es opcional', () => {
    expect(validar(esquemaNuevoPedido, { items: [ITEM] }).mesaId).toBeUndefined();
    expect(validar(esquemaNuevoPedido, { mesaId: null, items: [ITEM] }).mesaId).toBeNull();
  });
});
