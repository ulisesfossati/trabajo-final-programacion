import { GraphQLError } from 'graphql';
import { z } from 'zod';

// Los mensajes de Zod salen en castellano en toda la API.
z.config(z.locales.es());

function errorCon(codigo: string, mensaje: string): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code: codigo } });
}

export function errorDeEntrada(mensaje: string): GraphQLError {
  return errorCon('BAD_USER_INPUT', mensaje);
}

export function noEncontrado(mensaje = 'No se encontró lo que buscabas.'): GraphQLError {
  return errorCon('NOT_FOUND', mensaje);
}

export function noAutenticado(mensaje = 'Necesitás iniciar sesión.'): GraphQLError {
  return errorCon('UNAUTHENTICATED', mensaje);
}

export function sinPermiso(): GraphQLError {
  return errorCon('FORBIDDEN', 'No tenés permisos para esta operación.');
}

export function demasiadosIntentos(mensaje = 'Demasiados intentos. Probá de nuevo en unos minutos.'): GraphQLError {
  return errorCon('TOO_MANY_REQUESTS', mensaje);
}

/**
 * Valida la entrada con un esquema de Zod. Si no lo cumple, lanza
 * BAD_USER_INPUT con el campo y el problema, nunca con el valor recibido:
 * repetirlo abriría la puerta a un XSS reflejado (fallas 5 a 7).
 */
export function validar<Esquema extends z.ZodType>(esquema: Esquema, datos: unknown): z.output<Esquema> {
  const resultado = esquema.safeParse(datos);
  if (resultado.success) return resultado.data;

  const problemas = resultado.error.issues.map((problema) =>
    problema.path.length ? `${problema.path.join('.')}: ${problema.message}` : problema.message
  );
  throw errorDeEntrada(problemas.join('; '));
}
