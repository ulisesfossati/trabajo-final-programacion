import { parse } from 'graphql';
import { describe, expect, it } from 'vitest';

import { profundidadDe } from '../../src/graphql/seguridad';

describe('profundidadDe', () => {
  it('cuenta el campo raiz como un nivel', () => {
    expect(profundidadDe(parse('{ pedido(id: "1") { id } }'))).toBe(2);
    expect(profundidadDe(parse('{ yo { usuario } }'))).toBe(2);
  });

  it('CA-8: una consulta de ocho niveles tiene profundidad 8', () => {
    const documento = parse(`{
      pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } }
    }`);
    expect(profundidadDe(documento)).toBe(8);
  });

  it('toma el camino mas largo', () => {
    const documento = parse('{ pedido(id: "1") { id mesa { numero } items { producto { nombre } } } }');
    expect(profundidadDe(documento)).toBe(4);
  });

  it('CA-4: los fragmentos con nombre suman sus campos', () => {
    const documento = parse(`
      { pedido(id: "1") { ...Nivel1 } }
      fragment Nivel1 on Pedido { mesa { ...Nivel2 } }
      fragment Nivel2 on Mesa { pedidos { mesa { pedidos { mesa { numero } } } } }
    `);
    expect(profundidadDe(documento)).toBe(7);
  });

  it('CA-5: los fragmentos en linea no suman un nivel', () => {
    const documento = parse(`{
      pedido(id: "1") { ... on Pedido { mesa { ... on Mesa { pedidos { id } } } } }
    }`);
    expect(profundidadDe(documento)).toBe(4);
  });

  it('los campos de introspeccion no cuentan', () => {
    expect(profundidadDe(parse('{ __typename pedido(id: "1") { __typename id } }'))).toBe(2);
    expect(profundidadDe(parse('{ __schema { types { fields { type { ofType { name } } } } } }'))).toBe(0);
  });

  it('no se cuelga con fragmentos ciclicos', () => {
    const documento = parse(`
      { pedido(id: "1") { ...A } }
      fragment A on Pedido { mesa { pedidos { ...A } } }
    `);
    expect(profundidadDe(documento)).toBeGreaterThan(0);
  });

  it('con varias operaciones devuelve la mas profunda', () => {
    const documento = parse(`
      query Corta { yo { usuario } }
      query Larga { pedido(id: "1") { mesa { pedidos { id } } } }
    `);
    expect(profundidadDe(documento)).toBe(4);
  });
});
