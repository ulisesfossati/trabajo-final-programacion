---

description: "Tareas de la base GraphQL"
---

# Tareas: Base GraphQL

**Entrada**: `specs/000-base-graphql/spec.md` y `plan.md`

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 0: preparación

Commit: `chore: dependencias y configuracion de graphql`. No lleva tests propios: no agrega comportamiento.

- [ ] T001 Instalar las dependencias con versión exacta y agregar los scripts `codegen`, `test`, `test:seguridad` y `test:e2e` · `npm run typecheck`
- [ ] T002 [P] Crear `vitest.config.ts` y `codegen.ts`, y sumarlos al `Dockerfile` y a `docker-compose.yml` · `docker compose up -d --build`
- [ ] T003 [CA-2] Escribir `src/graphql/schema.graphql` y `schema.test.graphql`, y generar `tipos.generados.ts` · `npm run codegen`

## Fase 1: tests en rojo

Commit: `test: base graphql (rojo)`.

- [ ] T004 [P] [CA-5 a CA-9] Tests de permisos · `tests/unitarios/permisos.test.ts` › `CA-5: sin sesion responde UNAUTHENTICATED` … `CA-9: con un rol permitido devuelve el usuario`
- [ ] T005 [P] [CA-10 a CA-12] Tests de errores y de `validar` · `tests/unitarios/errores.test.ts` › `CA-10: un error de Zod es BAD_USER_INPUT y no repite el valor recibido` …
- [ ] T006 [P] [CA-3, CA-4] Tests del contexto · `tests/unitarios/contexto.test.ts` › `CA-3: sin cookie el usuario es null`, `CA-4: con una sesion vigente trae el usuario`
- [ ] T007 [P] [CA-2, CA-13, CA-14, CA-15] Tests del esquema · `tests/unitarios/esquema.test.ts` › `CA-2: el esquema tiene todas las operaciones`, `CA-13: los enums se traducen a los valores internos`, `CA-14: con NODE_ENV=test existen resetear y sembrar`, `CA-15: fuera de test, resetear no existe`
- [ ] T008 [P] [CA-16, CA-17] Tests de `resetear` y `sembrar` con la base simulada, para no borrar la base de desarrollo · `tests/unitarios/entorno-test.test.ts` › `CA-16: resetear borra pedidos, reseñas y cierra las sesiones`, `CA-17: sembrar carga catalogo, mesas y usuarios`
- [ ] T009 [CA-1] Test de punta a punta · `tests/graphql/base.test.ts` › `CA-1: POST /graphql responde __typename`

## Fase 2: implementación

Commit: `feat: base graphql (verde)`.

- [ ] T010 [CA-12, CA-10, CA-11] `src/graphql/errores.ts` · pone en verde T005
- [ ] T011 [CA-5 a CA-9] `src/graphql/permisos.ts` · pone en verde T004
- [ ] T012 [CA-3, CA-4] `src/graphql/contexto.ts` y `loaders.ts` · pone en verde T006
- [ ] T013 [CA-13] `src/graphql/enums.ts` y `resolvers/index.ts` con un archivo vacío por tipo · pone en verde `CA-13`
- [ ] T014 [CA-2, CA-14, CA-15] `src/graphql/servidor.ts` y `seguridad.ts` · pone en verde T007
- [ ] T015 [CA-16, CA-17] `docker/initdb/01-esquema.sql`, `src/tipos.ts`, `src/inicializar.ts`, `src/services/entorno-test.service.ts` y `resolvers/entorno-test.ts` · pone en verde T008
- [ ] T016 [CA-1] Montar `/graphql` en `src/app.ts` · pone en verde T009

## Fase 3: cierre

- [ ] T017 [CA-18] Correr `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck` dentro del contenedor recién construido
- [ ] T018 [P] `tests/graphql/ayudas.ts`: contextos de anónimo, cliente, barista y admin para los tests de resolvers de todo el grupo
- [ ] T019 [P] Esqueletos de `SEGURIDAD-GRAPHQL.md` (un título por falla, de la 25 a la 32) y del `README.md` (cómo levantar, niveles de tests, esquema y ejemplos)

## Fase 4: aviso de Apollo 4 (agregada el 19/12)

- [ ] T020 [CA-19, CA-20] Tests en rojo, commit `test: get a /graphql solo con json (rojo)` · `tests/seguridad-graphql/get-con-content-type.test.ts` › `CA-19: un get con content-type message/http responde 415`, `CA-19: un get con text/plain responde 415`, `CA-20: un get con application/json responde la consulta`
- [ ] T021 [CA-19, CA-20] `soloJsonEnGet` en `src/graphql/peticion.ts` y montarlo en `src/app.ts` antes de `unaSolaOperacion`, commit `feat: get a /graphql solo con json (verde)` · pone en verde T020
