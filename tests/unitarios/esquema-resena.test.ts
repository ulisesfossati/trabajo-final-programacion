import { describe, expect, it } from 'vitest';

import { esquemaResena } from '../../src/graphql/resolvers/resena';

describe('F7: esquema de una reseña', () => {
  it('CA-1: acepta texto de 1 a 500 caracteres y puntaje de 1 a 5', () => {
    for (const [texto, puntaje] of [['a', 1], ['a'.repeat(500), 5], ['Muy rico', 3]] as const) {
      expect(esquemaResena.safeParse({ texto, puntaje }).success).toBe(true);
    }
  });

  it('CA-2: rechaza texto vacío, sólo espacios o de 501 caracteres', () => {
    for (const texto of ['', '   ', 'a'.repeat(501)]) {
      expect(esquemaResena.safeParse({ texto, puntaje: 3 }).success).toBe(false);
    }
  });

  it('CA-3: rechaza puntaje 0, 6 o decimal', () => {
    for (const puntaje of [0, 6, 2.5, -1]) {
      expect(esquemaResena.safeParse({ texto: 'bien', puntaje }).success).toBe(false);
    }
  });
});
