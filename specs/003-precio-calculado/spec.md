# Especificación: Precio del dominio

**Carpeta**: `specs/003-precio-calculado/`

**Origen**: funcionalidad 3 del enunciado

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "`precio` sale de `calcularPrecio()`. El expreso mediano de Colombia vale $7.360. Ni la API ni el front recalculan precios por su cuenta."

## Qué resuelve

El precio de un producto no es una columna: se calcula con los gramos de café,
el precio por gramo de la variedad y el precio base. Esa regla vive en
`calcularPrecio()` (`src/catalogo.ts`). En GraphQL a un `Producto` se llega por
varios caminos (el catálogo, los ítems de un pedido, el más vendido del panel) y
en todos tiene que valer lo mismo.

## Historias de usuario

### HU-1: Un solo precio (P1)

Como cliente, quiero que el precio que veo en el menú sea el mismo que después
me cobra el pedido, para no llevarme sorpresas.

### HU-2: Una sola regla (P1)

Como integrante del grupo, quiero que el precio se calcule en un único lugar,
para que un cambio en la regla no deje versiones distintas dando vueltas.

## Criterios de aceptación

- **CA-1**: **Dado** el Espresso Mediano Colombia (27 g, $180 por gramo, base $2.500), **cuando** se pide su `precio`, **entonces** vale `7360`.
- **CA-2**: **Dado** un producto de pastelería (sin gramos de café), **cuando** se pide su `precio`, **entonces** vale su precio base: el Muffin de chocolate vale `2500`.
- **CA-3**: **Dado** cualquier producto del catálogo inicial, **cuando** se pide su `precio` por GraphQL, **entonces** coincide con `calcularPrecio()` aplicado a su fila.
- **CA-4**: **Dado** un producto, **cuando** se llega a él por `productos`, por `producto(id)` o desde otro tipo que lo contenga, **entonces** `precio` vale lo mismo: lo resuelve el campo `Producto.precio`, no cada consulta.
- **CA-5**: **Dado** que la base devuelve las columnas numéricas como texto (`"2500.00"`), **cuando** se pide `precio`, **entonces** la respuesta es un entero en pesos (`Int`), sin decimales ni texto.
- **CA-6**: **Dado** que en el test se reemplaza `calcularPrecio()` por una función que devuelve un valor conocido, **cuando** se pide `precio`, **entonces** la API devuelve ese valor: el resolver delega en `calcularPrecio()` y no tiene una fórmula propia.

## Fragmento de SDL

Sin cambios. Esta funcionalidad implementa un campo ya definido:

```graphql
type Producto {
  precio: Int!                # resultado de calcularPrecio(), en pesos
}
```

## Casos de error

No agrega errores propios: `precio` no recibe argumentos. Si el cálculo fallara
por un dato roto en la base, el cliente recibe el `INTERNAL_SERVER_ERROR`
genérico (`specs/031`).

## Fuera de alcance

- `ItemPedido.subtotal` y `Pedido.total`: se calculan al crear el pedido, con el precio de `calcularPrecio()` de ese momento (`specs/004`).
- El filtro `precioMax`, que usa esta misma función (`specs/002-productos-con-filtros`).
- El total del carrito que muestra el sitio antes de enviar el pedido: suma los `precio` que le dio la API, no vuelve a calcular el precio de un producto.

## Supuestos y decisiones

- **`calcularPrecio()` no se toca.** Se usa tal cual quedó en el TP4.
- **Los precios son enteros.** El catálogo inicial sólo tiene precios en pesos enteros, y el alta de productos por GraphQL pide `precioBase: Int!`, así que el resultado siempre entra en un `Int` sin redondear.
- **El precio se resuelve en el campo, no en la consulta.** Así vale para cualquier camino que llegue a un `Producto`, incluidos los que sumen otras especificaciones.
