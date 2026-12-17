# Plan de implementación: Consultas profundas

**Carpeta**: `specs/027-consultas-profundas/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Una regla de validación propia en el bloque de profundidad de
`src/graphql/seguridad.ts` recorre cada operación, sigue los fragmentos y
reporta un error si el camino más largo tiene más de 6 campos.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: graphql 16 (`ValidationRule`, `ValidationContext`)

**Datos**: ninguno

**Tests**: Vitest; la función de profundidad con tests unitarios, la regla con `server.executeOperation`

**Límites que aplican**: profundidad máxima 6

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`.
- [ ] Los mensajes son fijos, en castellano, y no repiten la consulta.

## Diseño

### Regla de validación

En `src/graphql/seguridad.ts`, bloque de la falla 27:

- `PROFUNDIDAD_MAXIMA = 6`.
- `profundidadDe(seleccion, fragmentos)`: función pura y exportada. Para cada campo suma 1 más la profundidad de su selección; un fragmento en línea o con nombre no suma, pero se recorre. Los campos que empiezan con `__` no cuentan. Lleva el conjunto de fragmentos del camino para no entrar dos veces al mismo.
- `limitarProfundidad`: `ValidationRule` que, en cada `OperationDefinition`, calcula la profundidad con los fragmentos del documento (`context.getFragment`) y, si pasa de 6, reporta el error con el mensaje fijo.
- Se agrega a `reglasDeValidacion`.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Consulta cíclica que multiplica el trabajo | Profundidad máxima 6, antes de ejecutar | `tests/seguridad-graphql/consultas-profundas.test.ts` › `CA-1`, `CA-2` |
| Esconder la profundidad en fragmentos | La regla sigue fragmentos con nombre y en línea | `tests/seguridad-graphql/consultas-profundas.test.ts` › `CA-4`, `CA-5` |
| Colgar la regla con fragmentos cíclicos | Conjunto de fragmentos visitados | `tests/unitarios/profundidad.test.ts` |
| Romper la barra o el menú | Test con sus consultas reales | `tests/seguridad-graphql/consultas-profundas.test.ts` › `CA-7` |

## Archivos

```text
src/graphql/seguridad.ts                           bloque de la falla 27
tests/unitarios/profundidad.test.ts                función profundidadDe
tests/seguridad-graphql/consultas-profundas.test.ts la regla en el servidor
SEGURIDAD-GRAPHQL.md                               sección de la falla 27
```
