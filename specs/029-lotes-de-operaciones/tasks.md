---

description: "Tareas de batching sin límite"
---

# Tareas: Batching sin límite

**Entrada**: `specs/029-lotes-de-operaciones/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`. CA-3 necesita `crearResena` (`specs/007`); mientras no esté, se prueba con la mutación que haya disponible.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 0: observar la falla a mano

- [ ] T001 En `localhost`, con `allowBatchedHttpRequests: true` puesto un momento, mandar un arreglo de operaciones con `curl` y guardar lo observado para `SEGURIDAD-GRAPHQL.md`. No se sube ese cambio.

## Fase 1: tests en rojo

Commit: `test: batching sin limite (rojo)`.

- [ ] T002 [CA-1, CA-4] Arreglos de 2, de 1 y vacío · `tests/seguridad-graphql/029-lotes.test.ts` › `CA-1: un arreglo de operaciones responde 400 con BAD_USER_INPUT`, `CA-4: un arreglo de una operacion o vacio tambien se rechaza`
- [ ] T003 [CA-2, CA-3] Arreglo de 500 y arreglo con una mutación · `tests/seguridad-graphql/029-lotes.test.ts` › `CA-2: un arreglo de 500 operaciones no ejecuta ninguna`, `CA-3: una mutacion dentro de un arreglo no se ejecuta`
- [ ] T004 [P] [CA-5, CA-6] Las peticiones normales siguen andando (guardas de regresión: pasan desde el commit rojo y tienen que seguir pasando) · `tests/seguridad-graphql/029-lotes.test.ts` › `CA-5: una operacion sola responde 200`, `CA-6: un documento con dos operaciones ejecuta solo la elegida`
- [ ] T005 [P] [CA-7] La opción está apagada de forma explícita · `tests/seguridad-graphql/029-lotes.test.ts` › `CA-7: el batching de apollo esta apagado`

## Fase 2: implementación

Commit: `feat: batching sin limite (verde)`.

- [ ] T006 [CA-1 a CA-4] `unaSolaOperacion` en `src/graphql/peticion.ts`, montado en `src/app.ts` · pone en verde T002 y T003
- [ ] T007 [CA-7] `allowBatchedHttpRequests: false` en `src/graphql/servidor.ts` · pone en verde T005

## Fase 3: cierre

- [ ] T008 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
- [ ] T009 Reflexión de la falla 29 en `SEGURIDAD-GRAPHQL.md`: qué es, cómo se observó, cómo se corrigió y qué test la cubre
- [ ] T010 Entrada en `USO-DE-IA.md` si el agente propuso algo que hubo que corregir
