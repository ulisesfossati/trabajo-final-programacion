import type { ApolloServerPlugin } from '@apollo/server';
import {
  getNamedType,
  getNullableType,
  getVariableValues,
  isInterfaceType,
  isListType,
  isObjectType,
  Kind,
  valueFromAST,
  type DocumentNode,
  type FieldNode,
  type FragmentDefinitionNode,
  type GraphQLArgument,
  type GraphQLFormattedError,
  type GraphQLNamedType,
  type GraphQLSchema,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationRule,
} from 'graphql';

import type { Contexto } from './contexto';
import { demasiadosIntentos, errorDeEntrada } from './errores';

/* -----------------------------------------------------------------------------
 * Falla 26 (specs/026): límite de alias por operación.
 * -------------------------------------------------------------------------- */

export const ALIAS_MAXIMOS = 5;

/** Se rechaza antes de ejecutar. Cada fragmento se calcula una sola vez. */
export const limitarAlias: ValidationRule = (context) => {
  const calculados = new Map<string, number>();
  const contar = (seleccion: SelectionSetNode | undefined): number => {
    let total = 0;
    for (const nodo of seleccion?.selections ?? []) {
      if (nodo.kind === Kind.FIELD) {
        total += (nodo.alias ? 1 : 0) + contar(nodo.selectionSet);
      } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
        total += contar(nodo.selectionSet);
      } else {
        const nombre = nodo.name.value;
        if (!calculados.has(nombre)) {
          // El 0 provisorio evita colgarse con un fragmento cíclico.
          calculados.set(nombre, 0);
          calculados.set(nombre, contar(context.getFragment(nombre)?.selectionSet));
        }
        total += calculados.get(nombre) ?? 0;
      }
    }
    return total;
  };
  return {
    OperationDefinition(operacion) {
      if (contar(operacion.selectionSet) > ALIAS_MAXIMOS) {
        context.reportError(errorDeEntrada(`La operación supera el máximo de ${ALIAS_MAXIMOS} alias.`));
      }
    },
  };
};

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

/* -----------------------------------------------------------------------------
 * Falla 28 (specs/028): límite de costo y de `limit`.
 * -------------------------------------------------------------------------- */

export const COSTO_MAXIMO = 5000;
export const LIMITE_MAXIMO = 50;
/** Una lista sin `limit` (los ítems de un pedido) se estima con el tope de ítems. */
const TAMANIO_DE_LISTA_SIN_LIMIT = 20;
const LIMITE_POR_DEFECTO = 20;
const MENSAJE_COSTO = 'La consulta es demasiado costosa. Pedí menos campos o listas más chicas.';
const MENSAJE_LIMITE = `El límite debe estar entre 1 y ${LIMITE_MAXIMO}.`;

export interface AnalisisDeCosto {
  costo: number;
  limitesFueraDeRango: number;
}

interface Recorrido {
  esquema: GraphQLSchema;
  variables: Record<string, unknown>;
  fragmentos: Map<string, FragmentDefinitionNode>;
  calculados: Map<string, number>;
  limitesFueraDeRango: number;
}

/** El `limit` de un campo: el escrito, el de las variables o el valor por defecto. */
function limiteDe(nodo: FieldNode, argumento: GraphQLArgument, variables: Record<string, unknown>): number {
  const escrito = nodo.arguments?.find((arg) => arg.name.value === 'limit');
  const valor = escrito ? valueFromAST(escrito.value, argumento.type, variables) : argumento.defaultValue;
  return typeof valor === 'number' ? valor : LIMITE_POR_DEFECTO;
}

function costoDeSeleccion(seleccion: SelectionSetNode | undefined, tipo: GraphQLNamedType | undefined, r: Recorrido): number {
  if (!seleccion || !tipo) return 0;
  let costo = 0;
  for (const nodo of seleccion.selections) {
    if (nodo.kind === Kind.FIELD) {
      if (nodo.name.value.startsWith('__')) continue;
      if (!isObjectType(tipo) && !isInterfaceType(tipo)) continue;
      const campo = tipo.getFields()[nodo.name.value];
      if (!campo) continue;

      let factor = 1;
      const argumento = campo.args.find((arg) => arg.name === 'limit');
      if (argumento) {
        const limite = limiteDe(nodo, argumento, r.variables);
        if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) r.limitesFueraDeRango++;
        factor = limite;
      } else if (isListType(getNullableType(campo.type))) {
        factor = TAMANIO_DE_LISTA_SIN_LIMIT;
      }
      costo += 1 + factor * costoDeSeleccion(nodo.selectionSet, getNamedType(campo.type), r);
    } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
      const condicion = nodo.typeCondition ? r.esquema.getType(nodo.typeCondition.name.value) : tipo;
      costo += costoDeSeleccion(nodo.selectionSet, condicion ?? undefined, r);
    } else {
      costo += costoDeFragmento(nodo.name.value, r);
    }
  }
  return costo;
}

/** Cada fragmento se calcula una vez, como en la profundidad. */
function costoDeFragmento(nombre: string, r: Recorrido): number {
  const conocido = r.calculados.get(nombre);
  if (conocido !== undefined) return conocido;
  const fragmento = r.fragmentos.get(nombre);
  if (!fragmento) return 0;
  r.calculados.set(nombre, 0);
  const tipo = r.esquema.getType(fragmento.typeCondition.name.value) ?? undefined;
  const costo = costoDeSeleccion(fragmento.selectionSet, tipo, r);
  r.calculados.set(nombre, costo);
  return costo;
}

/**
 * Estima el trabajo de una operación: cada campo suma 1 y cada lista
 * multiplica su selección por su `limit`. Necesita las variables, por eso no
 * es una regla de validación.
 */
export function analizarCosto(
  esquema: GraphQLSchema,
  documento: DocumentNode,
  operacion: OperationDefinitionNode,
  variablesRecibidas: Record<string, unknown> = {}
): AnalisisDeCosto {
  const coercion = getVariableValues(esquema, operacion.variableDefinitions ?? [], variablesRecibidas);
  const fragmentos = new Map<string, FragmentDefinitionNode>();
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragmentos.set(definicion.name.value, definicion);
  }
  const recorrido: Recorrido = {
    esquema,
    // Si las variables no son válidas la operación no se ejecuta: se estima con los valores por defecto.
    variables: coercion.coerced ?? {},
    fragmentos,
    calculados: new Map(),
    limitesFueraDeRango: 0,
  };
  const raiz = esquema.getRootType(operacion.operation) ?? undefined;
  const costo = costoDeSeleccion(operacion.selectionSet, raiz, recorrido);
  return { costo, limitesFueraDeRango: recorrido.limitesFueraDeRango };
}

/**
 * Corre después de validar y antes de ejecutar: si la operación pide listas
 * fuera de rango o cuesta demasiado, no se ejecuta ningún resolver.
 */
export const limitarCosto: ApolloServerPlugin<Contexto> = {
  async requestDidStart() {
    return {
      async didResolveOperation({ schema, document, operation, request, response }) {
        if (!operation) return;
        const { costo, limitesFueraDeRango } = analizarCosto(schema, document, operation, request.variables);
        if (limitesFueraDeRango === 0 && costo <= COSTO_MAXIMO) return;
        // Sin esto Apollo responde 500 a un error lanzado en un plugin: es la consulta la que está mal.
        response.http.status = 400;
        throw limitesFueraDeRango > 0 ? errorDeEntrada(MENSAJE_LIMITE) : demasiadosIntentos(MENSAJE_COSTO);
      },
    };
  },
};

/** Plugins de Apollo que agregan controles antes de ejecutar. */
export const pluginsDeSeguridad: ApolloServerPlugin<Contexto>[] = [limitarCosto];

/** Reglas que el motor aplica antes de ejecutar cada operación. */
export const reglasDeValidacion: ValidationRule[] = [
  limitarAlias,
  // Falla 27 (specs/027): límite de profundidad.
  limitarProfundidad,
  // Falla 28 (specs/028): el costo necesita las variables y va en pluginsDeSeguridad.
];

/* -----------------------------------------------------------------------------
 * Falla 31 (specs/031): errores sin stack, sin detalle interno y sin sugerencias.
 * -------------------------------------------------------------------------- */

const MENSAJE_INESPERADO = 'Ocurrió un error inesperado. Probá de nuevo.';
const CODIGOS_ESPERADOS = new Set([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_REQUESTS',
  'GRAPHQL_VALIDATION_FAILED',
  'GRAPHQL_PARSE_FAILED',
  'BAD_REQUEST',
]);

export function formatearError(
  formateado: GraphQLFormattedError,
  entorno = process.env.NODE_ENV,
  original?: unknown
): GraphQLFormattedError {
  const { stacktrace: _stack, ...extensiones } = (formateado.extensions ?? {}) as Record<string, unknown>;
  const codigo = typeof extensiones.code === 'string' ? extensiones.code : undefined;

  if (!codigo || !CODIGOS_ESPERADOS.has(codigo)) {
    // El detalle (SQL, rutas) queda en el log del servidor y no viaja al cliente.
    if (entorno !== 'test') console.error('[graphql] error inesperado:', original ?? formateado.message);
    return { ...formateado, message: MENSAJE_INESPERADO, extensions: { code: 'INTERNAL_SERVER_ERROR' } };
  }

  // Sin introspección, la sugerencia «Did you mean» igual deja descubrir el esquema.
  const mensaje = entorno === 'production' ? formateado.message.replace(/\s*Did you mean .*$/, '') : formateado.message;
  return { ...formateado, message: mensaje, extensions: extensiones };
}
