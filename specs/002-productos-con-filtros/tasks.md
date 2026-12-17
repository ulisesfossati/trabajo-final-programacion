---

description: "Tareas del catálogo con filtros"
---

# Tareas: Catálogo con filtros

**Entrada**: `specs/002-productos-con-filtros/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: tests en rojo

Commit: `test: catalogo con filtros (rojo)`.

- [ ] T001 [P] [CA-11 a CA-14] Validación del filtro y del límite · `tests/unitarios/filtro-productos.test.ts` › `CA-11: rechaza un texto vacio o de mas de 60 caracteres`, `CA-12: rechaza un precio maximo negativo`, `CA-13: rechaza un origen vacio o de mas de 40 caracteres`, `CA-14: rechaza un limite fuera de 1 a 50`
- [ ] T002 [CA-1, CA-8, CA-19] Listado sin filtro, sin sesión · `tests/graphql/productos.test.ts` › `CA-1: sin filtro devuelve los 20 productos activos`, `CA-8: un producto dado de baja no aparece`, `CA-19: el catalogo se puede consultar sin sesion`
- [ ] T003 [CA-2 a CA-7] Un test por filtro y uno combinado · `tests/graphql/productos.test.ts` › `CA-2: filtra por tipo` … `CA-7: un filtro sin coincidencias devuelve una lista vacia`
- [ ] T004 [CA-9, CA-10, CA-15] Entradas hostiles · `tests/graphql/productos.test.ts` › `CA-9: una inyeccion en el texto se busca como texto literal`, `CA-10: los comodines se buscan como caracteres literales`, `CA-15: el mensaje de error no repite la entrada`
- [ ] T005 [CA-14] Límite aplicado · `tests/graphql/productos.test.ts` › `CA-14: limit 5 devuelve a lo sumo 5 productos`
- [ ] T006 [CA-16, CA-17] Producto por id · `tests/graphql/productos.test.ts` › `CA-16: devuelve el producto por id`, `CA-17: devuelve null si el id no existe, no es un numero o esta dado de baja`
- [ ] T007 [P] [CA-18] Variedades · `tests/graphql/productos.test.ts` › `CA-18: devuelve las tres variedades con su descripcion`

## Fase 2: implementación

Commit: `feat: catalogo con filtros (verde)`.

- [ ] T008 [CA-11 a CA-14] Esquema de Zod del filtro en `src/graphql/resolvers/producto.ts` · pone en verde T001
- [ ] T009 [CA-5, CA-6, CA-10, CA-14] `precioMax`, `limite` y escape de comodines en `src/services/catalogo.service.ts` · pone en verde `CA-5`, `CA-6`, `CA-10` y `CA-14`
- [ ] T010 [CA-1 a CA-9, CA-15, CA-19] Resolver `Query.productos` y los campos de `Producto` · pone en verde T002 a T005
- [ ] T011 [CA-16, CA-17] Resolver `Query.producto` · pone en verde T006
- [ ] T012 [CA-18] Resolver `Query.variedades` · pone en verde T007

## Fase 3: cierre

- [ ] T013 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`: los tests REST de productos del TP4 siguen en verde
- [ ] T014 Ejemplo de `productos` con filtro en el README
