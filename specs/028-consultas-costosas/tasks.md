---

description: "Tareas de consultas costosas"
---

# Tareas: Consultas costosas

**Entrada**: `specs/028-consultas-costosas/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`. Para CA-8 y CA-9 hacen falta `pedidos` y sus campos (`specs/005` y `specs/006`).

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 0: observar la falla

- [ ] T001 En localhost, pedir listas enteras con todos sus campos (`pedidos(limit: 500) { items { producto { ... } } mesa { pedidos(limit: 500) { id } } }`). Anotar cuánto tarda y cuánto devuelve, para la sección de `SEGURIDAD-GRAPHQL.md`

## Fase 1: tests en rojo

Commit: `test: consultas costosas (rojo)`.

- [ ] T002 [P] [CA-1, CA-6, CA-7] Función de costo · `tests/unitarios/costo.test.ts` › `CA-1: cada campo suma y cada lista multiplica por su limit`, `CA-6: cada alias suma su parte`, `CA-7: los fragmentos cuestan lo mismo que escritos de corrido`, `CA-4: un limit de las variables se tiene en cuenta`
- [ ] T003 [CA-2 a CA-5, CA-8, CA-9] El plugin en el servidor · `tests/seguridad-graphql/consultas-costosas.test.ts` › `CA-2: una consulta que pasa el tope da TOO_MANY_REQUESTS`, `CA-3: no corre ningun resolver`, `CA-4: limit 500 se rechaza en la consulta y en las variables`, `CA-5: limit 0 o negativo se rechaza`, `CA-8: la barra y el menu pasan el tope`, `CA-9: una consulta cerca del tope se ejecuta`

## Fase 2: implementación

Commit: `feat: consultas costosas (verde)`.

- [ ] T004 [CA-1, CA-6, CA-7] `analizarCosto` en `src/graphql/seguridad.ts` · pone en verde T002
- [ ] T005 [CA-2 a CA-5, CA-8, CA-9] Plugin `limitarCosto` y registro en `servidor.ts` · pone en verde T003

## Fase 3: cierre

- [ ] T006 Sección «Falla 28» de `SEGURIDAD-GRAPHQL.md`: qué es, cómo se observó, cómo se corrigió y qué test la cubre
