import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { requiereRol, requiereSesion } from '../../src/graphql/permisos';
import type { UsuarioSesion } from '../../src/tipos';

const barista: UsuarioSesion = { id: 3, username: 'barista', rol: 'barista', nombre: 'Barista' };
const cliente: UsuarioSesion = { id: 5, username: 'cliente', rol: 'cliente', nombre: 'Cliente' };

function errorDe(accion: () => unknown): GraphQLError {
  try {
    accion();
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
  throw new Error('Se esperaba un GraphQLError y no se lanzó nada.');
}

describe('requiereSesion', () => {
  it('CA-5: sin sesion responde UNAUTHENTICATED', () => {
    const error = errorDe(() => requiereSesion({ usuario: null }));
    expect(error.extensions.code).toBe('UNAUTHENTICATED');
    expect(error.message).toBe('Necesitás iniciar sesión.');
  });

  it('CA-6: con sesion devuelve el usuario', () => {
    expect(requiereSesion({ usuario: cliente })).toEqual(cliente);
  });
});

describe('requiereRol', () => {
  it('CA-7: sin sesion responde UNAUTHENTICATED', () => {
    const error = errorDe(() => requiereRol({ usuario: null }, 'admin'));
    expect(error.extensions.code).toBe('UNAUTHENTICATED');
    expect(error.message).toBe('Necesitás iniciar sesión.');
  });

  it('CA-8: con un rol no permitido responde FORBIDDEN', () => {
    const error = errorDe(() => requiereRol({ usuario: cliente }, 'admin', 'barista'));
    expect(error.extensions.code).toBe('FORBIDDEN');
    expect(error.message).toBe('No tenés permisos para esta operación.');
  });

  it('CA-9: con un rol permitido devuelve el usuario', () => {
    expect(requiereRol({ usuario: barista }, 'admin', 'barista')).toEqual(barista);
  });
});
