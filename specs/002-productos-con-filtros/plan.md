# Plan de implementación: Catálogo con filtros

**Carpeta**: `specs/002-productos-con-filtros/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Los resolvers `productos`, `producto` y `variedades` validan la entrada con Zod
y llaman a `services/catalogo.service.ts`, que ya arma la consulta con
parámetros. Al servicio se le suman el precio máximo, el límite y el escape de
los comodines del texto.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, graphql 16, Zod

**Datos**: tabla `productos` (sin cambios)

**Tests**: Vitest; resolvers con `server.executeOperation`

**Límites que aplican**: `limit` de 1 a 50 (20 por defecto)

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/`.
- [ ] Toda consulta SQL es parametrizada.
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Resolvers

En `src/graphql/resolvers/producto.ts`:

- `Query.productos(filtro, limit)`: valida con el esquema de Zod y llama a `catalogo.listar({ tipo, variedad: origen, q: texto, precioMax, limite })`.
- `Query.producto(id)`: llama a `catalogo.obtener(id)` y devuelve `null` si no existe o no está activo.
- `Query.variedades`: llama a `catalogo.variedades()` y completa la descripción con `NOTAS_ORIGEN`.
- `Producto.tamanio`, `Producto.gramosCafe` y `Producto.variedad`: traducen las columnas `tamano`, `gramos` y `variedad` de la fila.

No controlan rol: el catálogo es público (CA-19).

### Servicios

`src/services/catalogo.service.ts`:

- `listar(filtros)`: se agregan `precioMax` y `limite` a `FiltrosCatalogo`. El texto se pasa con los comodines escapados (`\%`, `\_`) y `ILIKE ... ESCAPE '\'`. El precio máximo se aplica después de la consulta, sobre el precio de `calcularPrecio()`, y recién ahí se corta en `limite`. Los nombres `tipo`, `variedad` y `q` no cambian, para no romper la ruta REST mientras exista.
- `obtener(id)`: sin cambios. El resolver descarta el producto si `activo` es falso.
- `variedades()`: sin cambios.

### Loaders

No hace falta: son consultas raíz, una sola consulta SQL cada una.

### Validaciones con Zod

`src/graphql/resolvers/producto.ts` (esquema local, se exporta para el test unitario):

| Campo | Regla | Mensaje |
|---|---|---|
| `filtro.texto` | se recorta; de 1 a 60 caracteres | El texto de búsqueda debe tener entre 1 y 60 caracteres. |
| `filtro.origen` | se recorta; de 1 a 40 caracteres | El origen debe tener entre 1 y 40 caracteres. |
| `filtro.precioMax` | entero, mayor o igual a 0 | El precio máximo no puede ser negativo. |
| `limit` | entero de 1 a 50 | El límite debe estar entre 1 y 50. |

`tipo` no se valida a mano: lo rechaza el motor si no es un valor del enum.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Inyección SQL por `texto` u `origen` (falla 2 del TP4) | Los valores viajan como parámetros (`$1`, `$2`), nunca concatenados | `tests/graphql/productos.test.ts` › `CA-9` |
| Un `%` trae todo el catálogo | Se escapan los comodines de `LIKE` | `tests/graphql/productos.test.ts` › `CA-10` |
| Inyección por el id (falla 1 del TP4) | `obtener` sólo acepta enteros y usa un parámetro | `tests/graphql/productos.test.ts` › `CA-17` |
| XSS reflejado en el mensaje de error (falla 5 del TP4) | Los mensajes son fijos y no repiten la entrada; la API tampoco devuelve el eco de los filtros | `tests/graphql/productos.test.ts` › `CA-15` |
| Listas enormes (falla 28) | `limit` de 1 a 50 | `tests/graphql/productos.test.ts` › `CA-14` |

## Archivos

```text
src/graphql/resolvers/producto.ts         resolvers y esquema de Zod del filtro
src/services/catalogo.service.ts          precioMax, limite y escape de comodines
tests/unitarios/filtro-productos.test.ts  validación del filtro
tests/graphql/productos.test.ts           productos, producto y variedades
```
