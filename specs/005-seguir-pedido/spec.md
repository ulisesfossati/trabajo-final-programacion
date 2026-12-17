# Especificación: Seguir un pedido

**Carpeta**: `specs/005-seguir-pedido/`

**Origen**: funcionalidad 5 del enunciado

**Responsable**: Nacho

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "`pedido(id)` es público y devuelve el estado, los ítems y el total. Un pedido puede tener mesa o no (para retirar)."

## Qué resuelve

Después de pedir, el cliente quiere saber en qué está su pedido. En GraphQL el
pedido se arma por partes: el pedido, sus ítems con su producto y su mesa. Cada
relación tiene su propio resolver, así que un pedido sin mesa no rompe nada y a
la mesa se puede llegar desde el pedido y al revés.

## Historias de usuario

### HU-1: Ver cómo va mi pedido (P1)

Como cliente, quiero consultar mi pedido con su número, para saber si ya está
listo.

### HU-2: Pedido con mesa o para retirar (P1)

Como barista, quiero saber si un pedido va a una mesa o se retira en la barra,
para saber a dónde llevarlo.

## Criterios de aceptación

- **CA-1**: **Dado** el pedido de referencia de `specs/004` ya creado, **cuando** se pide `pedido(id)` sin sesión, **entonces** devuelve `estado` `PENDIENTE`, `total` `17220` y sus dos ítems con `producto { nombre }`, `cantidad` y `subtotal` (`14720` y `2500`).
- **CA-2**: **Dado** un id que no existe, **cuando** se pide `pedido(id)`, **entonces** devuelve `null`, sin errores.
- **CA-3**: **Dado** un id que no es un número (`abc` o `1 OR 1=1`), **cuando** se pide `pedido(id)`, **entonces** devuelve `null`, sin errores ni `INTERNAL_SERVER_ERROR`.
- **CA-4**: **Dado** un pedido para retirar, **cuando** se pide su `mesa`, **entonces** es `null`.
- **CA-5**: **Dado** un pedido de la mesa 4, **cuando** se pide `mesa { id numero }`, **entonces** `numero` es `4`.
- **CA-6**: **Dado** un pedido, **cuando** se pide `creadoEn`, **entonces** es una fecha en formato ISO 8601.
- **CA-7**: **Dada** una mesa con varios pedidos, **cuando** se pide `mesa { pedidos }` desde uno de ellos, **entonces** vienen los pedidos de esa mesa, los más nuevos primero.
- **CA-8**: **Dada** una mesa con pedidos en distintos estados, **cuando** se pide `mesa { pedidos(estado: PENDIENTE, limit: 1) }`, **entonces** viene a lo sumo un pedido y está `PENDIENTE`.
- **CA-9**: **Dado** un `limit` fuera de 1 a 50 en `Mesa.pedidos`, pasado en las variables, **cuando** se ejecuta la consulta, **entonces** responde `BAD_USER_INPUT` con el mensaje «El límite debe estar entre 1 y 50.».

## Fragmento de SDL

Sin cambios. Esta funcionalidad implementa campos ya definidos:

```graphql
type ItemPedido { producto: Producto! cantidad: Int! subtotal: Int! }

type Mesa {
  id: ID!
  numero: Int!
  pedidos(estado: EstadoPedido, limit: Int = 20): [Pedido!]!   # personal
}

type Pedido {
  id: ID!
  mesa: Mesa                  # null = para retirar en la barra
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!           # ISO 8601
}

type Query {
  pedido(id: ID!): Pedido
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| `limit` fuera de 1 a 50 en `Mesa.pedidos` | `BAD_USER_INPUT` | El límite debe estar entre 1 y 50. | CA-9 |

Un id que no existe o no es un número no es un error: `pedido(id)` devuelve
`null`, igual que `producto(id)`.

## Fuera de alcance

- Quién puede ver `Mesa.pedidos`: el campo es del personal y lo controla `specs/030-autorizacion-por-campo`. Esta especificación sólo lo resuelve.
- Pasar `Pedido.items`, `Pedido.mesa`, `ItemPedido.producto` y `Mesa.pedidos` a DataLoader: `specs/010-sin-n-mas-1`. Acá llaman al servicio directo.
- Los campos de `Producto` (precio, tamaño, variedad): `specs/002` y `specs/003`.
- La pantalla del sitio que muestra el pedido.

## Supuestos y decisiones

- **`pedido(id)` es público**, como pide el enunciado. No expone datos personales: el esquema no tiene el nombre del cliente. Los ids son correlativos, así que se puede mirar el pedido de otro; es lo que pide el enunciado y no hay nada sensible para leer.
- **`total` y `subtotal` son enteros en pesos.** La base guarda `NUMERIC` y devuelve texto (`"17220.00"`): los resolvers lo convierten.
- **El producto de un ítem se muestra aunque esté dado de baja**: un pedido viejo sigue mostrando lo que se pidió.
- **`Mesa.pedidos` trae los más nuevos primero**, con 20 por defecto y 50 como máximo.
