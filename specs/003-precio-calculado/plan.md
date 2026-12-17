# Plan de implementación: Precio del dominio

**Carpeta**: `specs/003-precio-calculado/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Un único resolver de campo, `Producto.precio`, que devuelve
`calcularPrecio(fila)`. Como el padre de todo resolver de `Producto` es la fila
de la base, el precio queda bien sin importar por dónde se llegue al producto.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, graphql 16

**Datos**: tabla `productos` (sin cambios)

**Tests**: Vitest; resolvers con `server.executeOperation`

**Límites que aplican**: ninguno propio

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/` (acá llama a la función de dominio `calcularPrecio`; no hay entrada ni rol).
- [ ] Toda consulta SQL es parametrizada (no agrega consultas).
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Resolvers

En `src/graphql/resolvers/producto.ts`:

```ts
Producto: {
  precio: (producto) => calcularPrecio(producto),
}
```

El mapper de codegen hace que `producto` sea la fila `Producto` de
`src/tipos.ts`, que tiene `gramos`, `precio_por_gramo` y `precio_base`.

### Servicios

Sin cambios. `catalogo.listar` y `catalogo.obtener` ya devuelven la fila
completa.

### Loaders

No hace falta: el precio sale de la fila que ya está cargada.

### Validaciones con Zod

No aplica: el campo no recibe argumentos.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| El cliente manda el precio y el servidor le cree (falla 9 del TP4) | Ninguna entrada del esquema acepta un precio para un pedido: siempre lo calcula el servidor | `tests/graphql/productos.test.ts` › `CA-3` |
| Dos fórmulas distintas dan dos precios | La fórmula sólo existe en `calcularPrecio()` | `tests/unitarios/precio.test.ts` › `CA-6` |

## Archivos

```text
src/graphql/resolvers/producto.ts    resolver del campo Producto.precio
tests/unitarios/precio.test.ts       precio de cada producto del catálogo y delegación en calcularPrecio
tests/graphql/productos.test.ts      precio por los distintos caminos
```
