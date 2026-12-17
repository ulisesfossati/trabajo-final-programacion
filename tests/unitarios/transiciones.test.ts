import { describe, expect, it } from 'vitest';

import { ENUMS } from '../../src/graphql/enums';
import { puedeCambiarEstado } from '../../src/services/pedidos.service';

// El servicio trabaja con los valores internos ('abierto', 'preparando', ...).
const { PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO, CANCELADO } = ENUMS.EstadoPedido;
const TODOS = [PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO, CANCELADO];

describe('puedeCambiarEstado', () => {
  it('CA-1: avanza de PENDIENTE a ENTREGADO paso a paso', () => {
    expect(puedeCambiarEstado(PENDIENTE, EN_PREPARACION)).toBe(true);
    expect(puedeCambiarEstado(EN_PREPARACION, LISTO)).toBe(true);
    expect(puedeCambiarEstado(LISTO, ENTREGADO)).toBe(true);
  });

  it('CA-2: cancela un pedido PENDIENTE', () => {
    expect(puedeCambiarEstado(PENDIENTE, CANCELADO)).toBe(true);
  });

  it('CA-3: no saltea pasos', () => {
    expect(puedeCambiarEstado(PENDIENTE, LISTO)).toBe(false);
    expect(puedeCambiarEstado(PENDIENTE, ENTREGADO)).toBe(false);
    expect(puedeCambiarEstado(EN_PREPARACION, ENTREGADO)).toBe(false);
  });

  it('CA-4: no vuelve atras', () => {
    expect(puedeCambiarEstado(LISTO, EN_PREPARACION)).toBe(false);
    expect(puedeCambiarEstado(LISTO, PENDIENTE)).toBe(false);
    expect(puedeCambiarEstado(EN_PREPARACION, PENDIENTE)).toBe(false);
  });

  it('CA-5: no cancela un pedido en preparacion o listo', () => {
    expect(puedeCambiarEstado(EN_PREPARACION, CANCELADO)).toBe(false);
    expect(puedeCambiarEstado(LISTO, CANCELADO)).toBe(false);
  });

  it('CA-6: no mueve un pedido entregado o cancelado', () => {
    for (const hacia of TODOS) {
      expect(puedeCambiarEstado(ENTREGADO, hacia)).toBe(false);
      expect(puedeCambiarEstado(CANCELADO, hacia)).toBe(false);
    }
  });

  it('CA-7: no pasa al mismo estado', () => {
    for (const estado of TODOS) {
      expect(puedeCambiarEstado(estado, estado)).toBe(false);
    }
  });

  it('un estado desconocido no pasa a ningun lado', () => {
    expect(puedeCambiarEstado('inventado', PENDIENTE)).toBe(false);
    expect(puedeCambiarEstado(PENDIENTE, 'inventado')).toBe(false);
  });
});
