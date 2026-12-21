---

description: "Tareas de sesión por GraphQL"
---

# Tareas: Sesión por GraphQL

**Entrada**: `specs/008-sesion/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`. No depende de otras funcionalidades.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: tests en rojo

Commit: `test: sesion graphql (rojo)`. Se corren, se comprueba con `git status` que no hay cambios en `src/` y recién ahí se commitean.

- [ ] T001 [CA-1] Login correcto devuelve el usuario y deja la cookie · `tests/graphql/sesion.test.ts` › `CA-1: login correcto devuelve el usuario y deja la cookie sid`
- [ ] T002 [CA-2, CA-3] Usuario inexistente y contraseña mala dan lo mismo · `tests/graphql/sesion.test.ts` › `CA-2: usuario inexistente da UNAUTHENTICATED`, `CA-3: contrasena mala da el mismo codigo y el mismo mensaje`
- [ ] T003 [CA-4 a CA-6] Entradas con HTML, vacías y demasiado largas · `tests/graphql/sesion.test.ts` › `CA-4`, `CA-5`, `CA-6`
- [ ] T004 [CA-8, CA-9] `yo` con y sin sesión · `tests/graphql/sesion.test.ts` › `CA-8`, `CA-9`
- [ ] T005 [CA-10, CA-11] `logout` con y sin sesión · `tests/graphql/sesion.test.ts` › `CA-10`, `CA-11`
- [ ] T006 [CA-12, CA-16] El recorrido por HTTP y la respuesta sin contraseña · `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-12`, `CA-16`
- [ ] T007 [CA-13 a CA-15] Banderas de la cookie, identificadores y vencimiento · `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-13`, `CA-14`, `CA-15`
- [ ] T008 [CA-7] Inyección SQL en el login por variables · `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-7`

## Fase 2: implementación

Commit: `feat: sesion graphql (verde)`.

- [ ] T009 `noAutenticado(mensaje?)` en `src/graphql/errores.ts` · lo necesita T010
- [ ] T010 [CA-1 a CA-11] `login`, `logout` y `yo` en `src/graphql/resolvers/sesion.ts` · pone en verde T001 a T005
- [ ] T011 [CA-7, CA-12 a CA-16] Comprobar que los tests de seguridad pasan sin tocar `middleware/sesion.ts` · T006 a T008

CA-9 pasa desde el rojo: sin resolver, `yo` ya devuelve `null`. Es una guarda de regresión y se justifica en el PR; se comprueba que puede fallar rompiendo a propósito lo que cuida, sin commitear.

## Fase 3: cierre

- [ ] T012 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
- [ ] T013 Probar a mano en `localhost` con la consola abierta: login, `yo`, logout
- [ ] T014 Migrar `tests/auth.test.ts` y las pruebas de sesión del TP4 a `/graphql` cuando se borren las rutas REST (lo hace el último PR)
