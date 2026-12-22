import type { GraphQLFormattedError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { formatearError } from '../../src/graphql/seguridad';

const GENERICO = 'Ocurrió un error inesperado. Probá de nuevo.';
const conCodigo = (message: string, code?: string): GraphQLFormattedError => ({
  message,
  extensions: { ...(code ? { code } : {}), stacktrace: ['Error: x', '    at /app/src/db.ts:1:1'] },
});

describe('#31: formatearError', () => {
  it('CA-1: un error no previsto sale genérico, sin SQL', () => {
    const sql = 'relation "pedidos" does not exist: SELECT * FROM pedidos WHERE id = $1';
    for (const entrada of [conCodigo(sql), conCodigo(sql, 'INTERNAL_SERVER_ERROR')]) {
      const salida = formatearError(entrada, 'production');
      expect(salida.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
      expect(salida.message).toBe(GENERICO);
      expect(JSON.stringify(salida)).not.toMatch(/SELECT|pedidos|db\.ts/);
    }
  });

  it('CA-2: un error esperado conserva su código y su mensaje', () => {
    for (const code of ['BAD_USER_INPUT', 'NOT_FOUND', 'UNAUTHENTICATED', 'FORBIDDEN', 'TOO_MANY_REQUESTS', 'GRAPHQL_VALIDATION_FAILED']) {
      const salida = formatearError(conCodigo('Mensaje esperado.', code), 'production');
      expect(salida.extensions?.code).toBe(code);
      expect(salida.message).toBe('Mensaje esperado.');
    }
  });

  it('CA-3: ningún error lleva stacktrace', () => {
    for (const code of ['BAD_USER_INPUT', undefined]) {
      expect(formatearError(conCodigo('algo', code), 'development').extensions).not.toHaveProperty('stacktrace');
    }
  });

  it('CA-4: en producción se quita la sugerencia «Did you mean»', () => {
    const entrada = conCodigo('Cannot query field "cambiarRo" on type "Mutation". Did you mean "cambiarRol"?', 'GRAPHQL_VALIDATION_FAILED');
    expect(formatearError(entrada, 'production').message).not.toMatch(/Did you mean|cambiarRol/);
    expect(formatearError(entrada, 'development').message).toMatch(/Did you mean/);
  });
});
