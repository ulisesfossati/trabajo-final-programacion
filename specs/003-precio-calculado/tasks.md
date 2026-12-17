---

description: "Tareas del precio del dominio"
---

# Tareas: Precio del dominio

**Entrada**: `specs/003-precio-calculado/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`). Va en la misma rama que el catálogo (`specs/002-productos-con-filtros`), después de sus commits.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: tests en rojo

Commit: `test: precio del dominio (rojo)`.

- [ ] T001 [P] [CA-1, CA-2, CA-5] Precio de los dos casos del enunciado · `tests/graphql/productos.test.ts` › `CA-1: el espresso mediano de colombia vale 7360`, `CA-2: la pasteleria vale su precio base`, `CA-5: el precio es un entero en pesos`
- [ ] T002 [P] [CA-3] El precio de cada producto del catálogo coincide con `calcularPrecio()` · `tests/unitarios/precio.test.ts` › `CA-3: el precio de cada producto sale de calcularPrecio`
- [ ] T003 [CA-4] Mismo precio por la lista y por id · `tests/graphql/productos.test.ts` › `CA-4: el precio es el mismo en productos y en producto(id)`
- [ ] T004 [P] [CA-6] Con `calcularPrecio()` reemplazada por un valor conocido, la API devuelve ese valor · `tests/unitarios/precio.test.ts` › `CA-6: el resolver delega en calcularPrecio`

## Fase 2: implementación

Commit: `feat: precio del dominio (verde)`.

- [ ] T005 [CA-1 a CA-6] Resolver `Producto.precio` en `src/graphql/resolvers/producto.ts` · pone en verde T001 a T004

## Fase 3: cierre

- [ ] T006 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
