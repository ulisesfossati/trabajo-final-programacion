---

description: "Tareas de tamaño de petición sin límite"
---

# Tareas: Tamaño de petición sin límite

**Entrada**: `specs/032-peticiones-grandes/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`. Va en la misma rama que `specs/029-lotes-de-operaciones`.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 0: observar la falla a mano

- [ ] T001 En `localhost`, mandar con `curl` un cuerpo de unos 900 KB a `/graphql` y comprobar que el servidor lo acepta y lo analiza. Guardar lo observado para `SEGURIDAD-GRAPHQL.md`.

## Fase 1: tests en rojo

Commit: `test: tamaño de peticion (rojo)`.

- [ ] T002 [CA-1, CA-2] Cuerpo de 150 KB · `tests/seguridad-graphql/032-tamano.test.ts` › `CA-1: un cuerpo de mas de 100 KB responde 413 con BAD_USER_INPUT`, `CA-2: el cuerpo rechazado no ejecuta nada`
- [ ] T003 [P] [CA-4] El tamaño en las variables · `tests/seguridad-graphql/032-tamano.test.ts` › `CA-4: el limite cuenta tambien las variables`
- [ ] T004 [P] [CA-5] JSON mal formado · `tests/seguridad-graphql/032-tamano.test.ts` › `CA-5: un cuerpo que no es JSON responde 400 con BAD_USER_INPUT y no repite lo recibido`
- [ ] T005 [P] [CA-3, CA-6] Lo que no se tiene que romper (guardas de regresión: pasan desde el commit rojo y tienen que seguir pasando) · `tests/seguridad-graphql/032-tamano.test.ts` › `CA-3: un cuerpo de 90 KB se procesa`, `CA-6: el limite no alcanza a las otras rutas`

## Fase 2: implementación

Commit: `feat: tamaño de peticion (verde)`.

- [ ] T006 [CA-1 a CA-4] `cuerpoJson` con tope de 100 KB en `src/graphql/peticion.ts`, montado en `src/app.ts` antes del parser general · pone en verde T002 y T003
- [ ] T007 [CA-1, CA-5] `erroresDelCuerpo` · pone en verde T002 y T004

## Fase 3: cierre

- [ ] T008 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
- [ ] T009 Reflexión de la falla 32 en `SEGURIDAD-GRAPHQL.md`: qué es, cómo se observó, cómo se corrigió y qué test la cubre
- [ ] T010 Entrada en `USO-DE-IA.md` si el agente propuso algo que hubo que corregir
