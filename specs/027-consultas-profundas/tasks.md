---

description: "Tareas de consultas profundas"
---

# Tareas: Consultas profundas

**Entrada**: `specs/027-consultas-profundas/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`. Para CA-2 y CA-3 hacen falta `pedido(id)`, `Pedido.mesa` y `Mesa.pedidos` (`specs/005`).

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 0: observar la falla

- [ ] T001 En localhost, mandar `pedido { mesa { pedidos { mesa { pedidos { ... } } } } }` con ocho niveles. Anotar cuánto tarda y cuánto devuelve, para la sección de `SEGURIDAD-GRAPHQL.md`

## Fase 1: tests en rojo

Commit: `test: consultas profundas (rojo)`.

- [ ] T002 [P] [CA-8] Función de profundidad · `tests/unitarios/profundidad.test.ts` › `CA-8: una consulta de ocho niveles tiene profundidad 8`, `CA-4: los fragmentos con nombre suman sus campos`, `CA-5: los fragmentos en linea no suman un nivel`
- [ ] T003 [CA-1 a CA-7] La regla en el servidor · `tests/seguridad-graphql/consultas-profundas.test.ts` › `CA-1: profundidad 7 se rechaza`, `CA-2: con profundidad 7 no corre ningun resolver`, `CA-3: profundidad 6 anda`, `CA-4: se cuenta la profundidad dentro de fragmentos`, `CA-5: se cuenta dentro de fragmentos en linea`, `CA-6: una mutacion profunda se rechaza`, `CA-7: la barra y el menu pasan el limite`

## Fase 2: implementación

Commit: `feat: consultas profundas (verde)`.

- [ ] T004 [CA-1 a CA-8] `profundidadDe` y `limitarProfundidad` en `src/graphql/seguridad.ts` · pone en verde T002 y T003

## Fase 3: cierre

- [ ] T005 Sección «Falla 27» de `SEGURIDAD-GRAPHQL.md`: qué es, cómo se observó, cómo se corrigió y qué test la cubre
