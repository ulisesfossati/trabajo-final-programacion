# AGENTS.md

Contexto y reglas para cualquier agente de IA que trabaje en este repositorio
(Claude Code, OpenCode u otro). Las personas del grupo siguen las mismas reglas.

## El proyecto

Cafetería Origen: el sitio web y la API de una cafetería. Es el trabajo final de
Programación IV (UTN FRBB): migrar la API REST del TP4 a GraphQL, mantener
cerradas las 24 fallas de seguridad del TP4 y cerrar las fallas 25 a 32, que son
propias de GraphQL. El punto de partida es la etiqueta `entrega-tp4`.

## Stack

- Node 22 y TypeScript con `"strict": true`. El código corre con `tsx`, sin paso de compilación.
- Express 4, Apollo Server 4 (`@apollo/server` con `expressMiddleware`) y `graphql` 16. Las versiones están fijas en `package.json`: no se cambian sin avisar al grupo.
- PostgreSQL 16 con `pg`. La app se conecta como `origen_app`, un usuario que sólo lee y escribe datos: no puede tocar el esquema de la base.
- GraphQL Code Generator (`typescript-resolvers`), DataLoader y Zod.
- Tests con Vitest, Supertest y Playwright.
- Especificaciones con **Spec-Kit**, en `specs/NNN-nombre/`.

## Comandos

```bash
cp .env.example .env                              # una sola vez: completar las contraseñas
docker compose up -d --build                      # levanta la base y la app
docker compose exec app npm test                  # unitarios, resolvers e integración
docker compose exec app npm run test:seguridad    # batería de seguridad (TP4 + fallas 25 a 32)
docker compose exec app npm run check:security    # análisis estático de seguridad
npm run codegen                                   # regenera los tipos a partir del esquema
npm run typecheck                                 # tsc --noEmit
npm run test:e2e                                  # Playwright en la máquina: levanta su propio servidor (puerto 3100, base en memoria)
```

Después de cambiar `package.json` o `docker/initdb/` hay que reconstruir:
`docker compose up -d --build`. Si cambió `docker/initdb/`, además hay que
recrear el volumen de la base con `docker compose down -v` (borra los datos
locales).

## Estructura

```text
src/
  app.ts                  Express: cabeceras, estáticos, /api/salud y /graphql
  db.ts                   pool de PostgreSQL y query()
  catalogo.ts             calcularPrecio() y el catálogo inicial
  services/               lógica de negocio y SQL (una función por caso de uso)
  middleware/sesion.ts    sesiones y cookie `sid`
  graphql/
    schema.graphql        el esquema: única fuente de verdad
    schema.test.graphql   resetear y sembrar, sólo con NODE_ENV=test
    resolvers/            un archivo por tipo
    contexto.ts           { usuario, loaders, req, res }
    loaders.ts            DataLoader
    permisos.ts           requiereSesion(ctx) y requiereRol(ctx, ...roles)
    errores.ts            los errores con su extensions.code
    seguridad.ts          profundidad, costo, alias y formatError
  public/                 el sitio (index.html, admin.html, barra.html, js/)
tests/
  unitarios/              Vitest, sin base de datos
  graphql/                resolvers (executeOperation) e integración (Supertest)
  seguridad-graphql/      fallas 25 a 32 y la batería del TP4 migrada
  e2e/                    Playwright
  *.test.ts               tests del TP4 (node:test), mientras se migran
specs/NNN-nombre/         spec.md, plan.md y tasks.md de cada funcionalidad
.specify/                 plantillas, scripts y constitución de Spec-Kit
docs/sesiones/            sesiones exportadas del agente
```

## Orden de trabajo: primero SDD, después TDD

Cada funcionalidad (las 10 del enunciado y las fallas 25 a 32) sigue este orden,
y el historial de git lo tiene que mostrar:

1. `spec: <funcionalidad>`. La especificación, el plan y las tareas en `specs/NNN-nombre/`. Se aprueba en un PR revisado por otro integrante **antes** de escribir código.
2. `test: <funcionalidad> (rojo)`. Los tests de los criterios, fallando. Cada test nombra su criterio: `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
   - El rojo es una entrega aparte. Se escriben los tests, se corren, se comprueba con `git status` que no hay cambios en `src/` y se commitean. Recién después se escribe el código. No vale escribir el código primero y sacarlo para conseguir el rojo: el historial mostraría un TDD que no pasó.
   - Un test que pasa desde el rojo se justifica en el PR. Para comprobar que puede fallar, se rompe a propósito lo que cuida, sin commitear.
   - Si un cambio deja una función sin llamar, se buscan también los tests que la espían (`vi.spyOn(modulo, 'funcion')`). Un espía sobre una función que ya no se llama siempre da «no se llamó», así que el test sigue en verde sin medir nada.
3. `feat: <funcionalidad> (verde)`. La implementación que los pone en verde.
4. `refactor: <funcionalidad>`, sólo si hace falta.

Cómo se crea una especificación con Spec-Kit:

```bash
.specify/scripts/bash/create-new-feature.sh --number 4 --short-name crear-pedido "Crear pedido"
```

Eso crea `specs/004-crear-pedido/spec.md` a partir de la plantilla. `plan.md` y
`tasks.md` salen de `.specify/templates/`. Quien use los comandos del agente
(`/speckit-specify`, `/speckit-plan`, `/speckit-tasks`) los instala en su
máquina con `specify init --here --integration <agente>` y **no** sube la
carpeta de su agente ni pisa `.specify/templates/` ni `.specify/memory/`.

El número de la carpeta es el de la funcionalidad (`001` a `010`) o el de la
falla (`025` a `032`); `000` es la base común. El nombre va en minúsculas y con
guiones.

Toda especificación incluye: criterios de aceptación numerados en formato
Dado / Cuando / Entonces, el fragmento de SDL que agrega o cambia, los casos de
error con su `extensions.code`, el diseño (resolvers, servicios, loaders,
validaciones con Zod y riesgos de seguridad) y tareas chicas, cada una con el
test que la cubre.

## Reglas que no se negocian

1. **El agente no puede modificar un test para que pase.** Si un test está mal, primero se corrige la especificación, en un commit propio (`spec: ...`), y recién después el test.
2. **Sin `any`.** Tampoco en resolvers ni en tests. Los tipos de los resolvers salen de `npm run codegen`; si se cambia el esquema, se regenera y se sube el archivo generado en el mismo commit.
3. **Consultas parametrizadas.** Ningún valor que venga del cliente se concatena en un SQL: siempre `$1`, `$2`...
4. **Resolvers delgados.** Un resolver valida la entrada con Zod, controla el rol con `requiereSesion` o `requiereRol` y llama a `services/`. La lógica de negocio no se mueve a los resolvers.
5. **Errores sólo desde `src/graphql/errores.ts`**, en castellano y con su código. El mensaje nunca repite lo que mandó el cliente ni incluye stack, SQL o nombres de tablas. Un error esperado nunca termina como `INTERNAL_SERVER_ERROR`.
6. **La autorización se controla en cada campo que la necesita**, no sólo en la consulta raíz: a un mismo tipo se llega por más de un camino.
7. **Secretos fuera del repositorio.** Las contraseñas viven en `.env`, que no se sube. Nada de claves en el código, en los tests ni en los logs.
8. **No se borra un test del TP4**: se migra. Un test eliminado se justifica en el PR.
9. **Docker sigue andando**: `docker compose up -d --build` levanta todo, y la base conserva su usuario propio con contraseña.

## Códigos de error

| `extensions.code` | Cuándo |
|---|---|
| `BAD_USER_INPUT` | La entrada no pasa la validación (incluye los errores de Zod) |
| `NOT_FOUND` | Una mutación apunta a un id que no existe |
| `UNAUTHENTICATED` | Hace falta sesión y no hay |
| `FORBIDDEN` | Hay sesión, pero el rol no alcanza |
| `TOO_MANY_REQUESTS` | Se pasó el límite de intentos |
| `INTERNAL_SERVER_ERROR` | Error inesperado: mensaje genérico, sin detalles |

Una consulta que no cumple el esquema la rechaza el motor antes de ejecutarla,
con `GRAPHQL_VALIDATION_FAILED`: ese código no lo arma nuestro código.

Decisiones del grupo sobre lo que el enunciado no define: `pedido(id)` y
`producto(id)` con un id que no existe devuelven `null`; una mutación sobre un
id que no existe responde `NOT_FOUND`; cambiarse el propio rol responde
`FORBIDDEN`.

## Límites de seguridad

| Límite | Valor | Falla |
|---|---|---|
| Introspección | apagada con `NODE_ENV=production`, sin Sandbox ni Playground | 25 |
| Alias por operación | 5 como máximo | 26 |
| Profundidad de la consulta | 6 niveles como máximo | 27 |
| Costo de la consulta | tope fijado en `specs/028-*`; `limit` de las listas: 20 por defecto, 50 como máximo | 28 |
| Operaciones por petición | una sola (sin batching) | 29 |
| Autorización | por campo | 30 |
| Mensajes de error | sin sugerencias de campos en producción | 31 |
| Tamaño de la petición a `/graphql` | 100 KB | 32 |

Además: las mutaciones sólo entran por `POST` (nunca por `GET`), `csrfPrevention`
de Apollo queda activo y la cookie de sesión es la misma del TP4.

## Convenciones del código

- Nombres de dominio, mensajes y comentarios en castellano. Los comentarios explican el porqué, no lo que el código ya dice.
- El contexto de GraphQL tiene la forma `{ usuario, loaders, req, res }`.
- Los valores internos siguen siendo los del TP4 (roles `'admin'`, tipos `'espresso'`, estados `'abierto'`): la traducción a los enums del esquema está en un solo lugar, `src/graphql/enums.ts`.
- Cada integrante toca sus archivos de `resolvers/` y su bloque de `seguridad.ts`. Para cambiar `schema.graphql`, `app.ts` o `db.ts` se avisa antes al grupo.

## Git

- Una rama por funcionalidad, `feature/<nombre>`, con el nombre bien escrito (con tildes y ñ) y sin nombres de personas. Se integra a `main` con un PR revisado por otro integrante.
- Mensajes de commit en minúsculas, cortos, sin tildes y con el tipo adelante: `spec:`, `test:`, `feat:`, `refactor:`, `fix:`, `docs:`, `chore:`.
- Los archivos se agregan por nombre. Nunca `git add .` ni `git add -A`.
- Los commits que generó un agente llevan su trailer, por ejemplo `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. El autor del commit es siempre la persona.
- El agente no hace `push` a `main`, no une PRs y no reescribe el historial.

## Evidencia del uso del agente

- `USO-DE-IA.md`: la bitácora. Una entrada por cada vez que el agente devolvió algo mal o inseguro y cómo se detectó.
- `docs/sesiones/`: las sesiones exportadas (`/export` en Claude Code; la exportación o el link de `/share` en OpenCode). Antes de subir una sesión se revisa que no tenga contraseñas ni datos personales.
