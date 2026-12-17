---

description: "Plantilla de la lista de tareas de una funcionalidad"
---

# Tareas: [FUNCIONALIDAD]

**Entrada**: `specs/[NNN-nombre]/spec.md` y `plan.md`

Tareas chicas, cada una con el test que la cubre. El orden respeta TDD: primero
los tests en rojo y después el código que los pone en verde. Nadie, tampoco el
agente, cambia un test para que pase.

## Formato: `[ID] [P?] [CA] Descripción · test`

- **[P]**: se puede hacer en paralelo con otra tarea (archivos distintos).
- **[CA-n]**: criterio de la especificación que cubre la tarea.
- **test**: archivo y nombre del test que la verifica.

<!--
  Las tareas de abajo son de EJEMPLO: se reemplazan por las de la funcionalidad.
-->

## Fase 1: tests en rojo

Commit: `test: <funcionalidad> (rojo)`. Se corre la batería y se comprueba que cada test nuevo falla por el motivo esperado.

- [ ] T001 [CA-1] Test del caso feliz · `tests/graphql/[archivo].test.ts` › `CA-1: [nombre]`
- [ ] T002 [P] [CA-2] Test del caso de error · `tests/graphql/[archivo].test.ts` › `CA-2: [nombre]`

## Fase 2: implementación

Commit: `feat: <funcionalidad> (verde)`.

- [ ] T003 [CA-1] [Qué se implementa y en qué archivo] · pone en verde `CA-1: [nombre]`
- [ ] T004 [CA-2] [Qué se implementa y en qué archivo] · pone en verde `CA-2: [nombre]`

## Fase 3: cierre

- [ ] T005 Refactor, sólo si hace falta (commit `refactor: <funcionalidad>`), con la batería en verde antes y después
- [ ] T006 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
- [ ] T007 Documentar lo que corresponda: ejemplo de la operación en el README, reflexión en `SEGURIDAD-GRAPHQL.md`, entrada en `USO-DE-IA.md`
