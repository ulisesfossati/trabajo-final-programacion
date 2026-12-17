# Plan de implementación: Consultas costosas

**Carpeta**: `specs/028-consultas-costosas/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Una función pura calcula el costo de una operación recorriendo su selección con
los tipos del esquema y los `limit` ya resueltos con las variables. Un plugin de
Apollo la llama en `didResolveOperation` y corta la petición si algún `limit`
está fuera de 1 a 50 o si el costo pasa de 5000.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4 (plugins), graphql 16 (`getVariableValues`, `valueFromAST`)

**Datos**: ninguno

**Tests**: Vitest; la función de costo con tests unitarios, el plugin con `server.executeOperation`

**Límites que aplican**: costo máximo 5000; `limit` de 1 a 50 (20 por defecto)

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`.
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Cálculo del costo

En `src/graphql/seguridad.ts`, bloque de la falla 28:

- `COSTO_MAXIMO = 5000`, `LIMITE_MAXIMO = 50`, `TAMANIO_DE_LISTA_SIN_LIMIT = 20`.
- `analizarCosto({ esquema, documento, operacion, variables })`: función pura y exportada. Devuelve `{ costo, limitesFueraDeRango }`.
  - Resuelve las variables con `getVariableValues` (aplica los valores por defecto de la operación).
  - Recorre la selección desde el tipo raíz: por cada campo busca su definición en el tipo padre, suma 1 y, si el tipo es una lista, multiplica la selección por su `limit` (o por 20 si no tiene). Los fragmentos se siguen con el tipo de su condición; los campos `__*` no suman.
  - Cada `limit` resuelto fuera de 1 a 50 se cuenta en `limitesFueraDeRango`.

### Plugin

- `limitarCosto`: plugin con `requestDidStart → didResolveOperation`. Si hay `limit` fuera de rango lanza `errorDeEntrada('El límite de una lista debe estar entre 1 y 50.')`; si el costo pasa el tope, `demasiadosIntentos('La consulta es demasiado costosa. …')`. A los dos les pone HTTP 400: sin eso Apollo responde 500 a un error lanzado en un plugin.
- `pluginsDeSeguridad = [limitarCosto]`, registrado en `crearServidor` (`src/graphql/servidor.ts`).

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Listas enormes (`limit: 500`) | Ningún `limit` fuera de 1 a 50, en la consulta o en las variables | `tests/seguridad-graphql/consultas-costosas.test.ts` › `CA-4`, `CA-5` |
| Listas anidadas que multiplican filas | Costo estimado con tope de 5000 | `tests/seguridad-graphql/consultas-costosas.test.ts` › `CA-2`, `CA-3` |
| Esconder costo en fragmentos o alias | El cálculo sigue fragmentos y suma cada alias | `tests/unitarios/costo.test.ts` › `CA-6`, `CA-7` |
| Romper la barra o el menú | Test con sus consultas reales | `tests/seguridad-graphql/consultas-costosas.test.ts` › `CA-8` |

## Archivos

```text
src/graphql/seguridad.ts                            bloque de la falla 28 y pluginsDeSeguridad
src/graphql/servidor.ts                             plugins: pluginsDeSeguridad
tests/unitarios/costo.test.ts                       función analizarCosto
tests/seguridad-graphql/consultas-costosas.test.ts  el plugin en el servidor
SEGURIDAD-GRAPHQL.md                                sección de la falla 28
```
