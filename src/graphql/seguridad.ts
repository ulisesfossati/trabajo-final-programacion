import {
  Kind,
  type DocumentNode,
  type FragmentDefinitionNode,
  type GraphQLFormattedError,
  type SelectionSetNode,
  type ValidationRule,
} from 'graphql';

import { errorDeEntrada } from './errores';

/* -----------------------------------------------------------------------------
 * Falla 27 (specs/027): límite de profundidad.
 * -------------------------------------------------------------------------- */

export const PROFUNDIDAD_MAXIMA = 6;
const MENSAJE_PROFUNDIDAD = `La consulta supera la profundidad máxima permitida (${PROFUNDIDAD_MAXIMA} niveles).`;

type BuscarFragmento = (nombre: string) => FragmentDefinitionNode | null | undefined;

/**
 * Profundidad de una selección: cada campo suma 1 más la de su selección; un
 * fragmento (en línea o con nombre) no suma, pero se recorre. La introspección
 * (`__*`) no cuenta: en producción está apagada (falla 25).
 *
 * La profundidad de cada fragmento se calcula una sola vez: sin eso, fragmentos
 * que se usan dos veces cada uno harían crecer el cálculo exponencialmente.
 */
function profundidadDeSeleccion(
  seleccion: SelectionSetNode | undefined,
  buscar: BuscarFragmento,
  calculados: Map<string, number>
): number {
  if (!seleccion) return 0;
  let maxima = 0;
  for (const nodo of seleccion.selections) {
    let profundidad = 0;
    if (nodo.kind === Kind.FIELD) {
      if (nodo.name.value.startsWith('__')) continue;
      profundidad = 1 + profundidadDeSeleccion(nodo.selectionSet, buscar, calculados);
    } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
      profundidad = profundidadDeSeleccion(nodo.selectionSet, buscar, calculados);
    } else {
      profundidad = profundidadDeFragmento(nodo.name.value, buscar, calculados);
    }
    maxima = Math.max(maxima, profundidad);
  }
  return maxima;
}

function profundidadDeFragmento(nombre: string, buscar: BuscarFragmento, calculados: Map<string, number>): number {
  const conocida = calculados.get(nombre);
  if (conocida !== undefined) return conocida;
  const fragmento = buscar(nombre);
  if (!fragmento) return 0;
  // Un fragmento cíclico lo rechaza NoFragmentCyclesRule; acá sólo se evita colgarse.
  calculados.set(nombre, 0);
  const profundidad = profundidadDeSeleccion(fragmento.selectionSet, buscar, calculados);
  calculados.set(nombre, profundidad);
  return profundidad;
}

/** La profundidad de la operación más profunda del documento. */
export function profundidadDe(documento: DocumentNode): number {
  const fragmentos = new Map<string, FragmentDefinitionNode>();
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragmentos.set(definicion.name.value, definicion);
  }
  const buscar: BuscarFragmento = (nombre) => fragmentos.get(nombre);
  const calculados = new Map<string, number>();

  let maxima = 0;
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.OPERATION_DEFINITION) {
      maxima = Math.max(maxima, profundidadDeSeleccion(definicion.selectionSet, buscar, calculados));
    }
  }
  return maxima;
}

/** Rechaza la operación antes de ejecutarla: el motor no corre ningún resolver. */
export const limitarProfundidad: ValidationRule = (context) => {
  const calculados = new Map<string, number>();
  return {
    OperationDefinition(operacion) {
      const profundidad = profundidadDeSeleccion(
        operacion.selectionSet,
        (nombre) => context.getFragment(nombre),
        calculados
      );
      if (profundidad > PROFUNDIDAD_MAXIMA) context.reportError(errorDeEntrada(MENSAJE_PROFUNDIDAD));
    },
  };
};

/** Reglas que el motor aplica antes de ejecutar cada operación. */
export const reglasDeValidacion: ValidationRule[] = [
  // Falla 26 (specs/026): límite de alias por operación.
  // Falla 27 (specs/027): límite de profundidad.
  limitarProfundidad,
  // Falla 28 (specs/028): límite de costo.
];

// Falla 31 (specs/031): ocultar el stack, el detalle interno y las sugerencias de campos.
export function formatearError(formateado: GraphQLFormattedError): GraphQLFormattedError {
  return formateado;
}
