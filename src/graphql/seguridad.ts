import type { GraphQLFormattedError, ValidationRule } from 'graphql';

/** Reglas que el motor aplica antes de ejecutar cada operación. */
export const reglasDeValidacion: ValidationRule[] = [
  // Falla 26 (specs/026): límite de alias por operación.
  // Falla 27 (specs/027): límite de profundidad.
  // Falla 28 (specs/028): límite de costo.
];

// Falla 31 (specs/031): ocultar el stack, el detalle interno y las sugerencias de campos.
export function formatearError(formateado: GraphQLFormattedError): GraphQLFormattedError {
  return formateado;
}
