# Especificación: Crear pedido

**Carpeta**: `specs/004-crear-pedido/`

**Origen**: funcionalidad 4 del enunciado

**Responsable**: Nacho

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "`crearPedido(input)` crea un pedido para una mesa o para retirar. Entre 1 y 20 ítems, cada cantidad entera entre 1 y 20. El total lo calcula el servidor con `calcularPrecio()`. El pedido nace `PENDIENTE`."

## Qué resuelve

Hoy el pedido entra por `POST /api/pedidos` con la mesa como texto libre y un
nombre de cliente. En GraphQL el pedido apunta a una mesa del salón (o a
ninguna, si es para retirar en la barra), y la validación de la entrada pasa a
un esquema de Zod con topes más chicos que los del TP4: nadie pide 50 cafés
desde una mesa.

## Historias de usuario

### HU-1: Pedir desde la mesa (P1)

Como cliente sentado en una mesa, quiero armar mi pedido desde el sitio y
mandarlo a la barra, para no tener que esperar al mozo.

### HU-2: Pedir para llevar (P1)

Como cliente que no se queda, quiero hacer un pedido sin mesa, para retirarlo
en la barra.

### HU-3: Un pedido que no se puede inflar (P1)

Como dueño de la cafetería, quiero que el servidor rechace cantidades absurdas,
negativas o con decimales, y que calcule el total él mismo, para que nadie
arme un pedido con un total falso.

## Criterios de aceptación

El pedido de referencia es el del enunciado: mesa 4, dos Espresso Mediano
Colombia ($7.360 cada uno) y un Muffin de chocolate ($2.500). En una base
recién creada son los productos 5 y 19.

- **CA-1**: **Dado** el pedido de referencia, **cuando** se ejecuta `crearPedido` sin sesión, **entonces** devuelve un pedido `PENDIENTE` con `total` `17220`, `mesa { numero }` `4` y dos ítems.
- **CA-2**: **Dado** un pedido sin `mesaId`, **cuando** se crea, **entonces** queda para retirar: `mesa` es `null`.
- **CA-3**: **Dado** un ítem con `cantidad: 0`, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` con el mensaje «La cantidad debe estar entre 1 y 20.» y no se guarda nada.
- **CA-4**: **Dado** un ítem con `cantidad: 21`, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` y no se guarda nada.
- **CA-5**: **Dado** un ítem con `cantidad: 1.5` (en las variables), **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` y no se guarda nada.
- **CA-6**: **Dado** un ítem con `cantidad: -5`, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` y no se guarda ningún pedido con total negativo (falla 9 del TP4).
- **CA-7**: **Dada** una lista de ítems vacía, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` con el mensaje «El pedido debe tener entre 1 y 20 ítems.».
- **CA-8**: **Dada** una lista de 21 ítems, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` con el mismo mensaje.
- **CA-9**: **Dado** un `mesaId` que no es una mesa del salón (`99`, `0` o `-1`), **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` y no se guarda nada.
- **CA-10**: **Dado** un `productoId` que no existe o no es un número, **cuando** se crea el pedido, **entonces** responde `BAD_USER_INPUT` con el mensaje «Uno de los productos del pedido no existe.» y no se guarda nada.
- **CA-11**: **Dado** un producto dado de baja, **cuando** se lo pide, **entonces** responde `BAD_USER_INPUT` con el mismo mensaje que CA-10.
- **CA-12**: **Dado** un `productoId` con HTML (`<img src=x onerror=alert(1)>`), **cuando** se crea el pedido, **entonces** el mensaje de error no repite lo que se mandó (fallas 5 y 7 del TP4).
- **CA-13**: **Dado** un pedido creado, **cuando** se pide cada ítem, **entonces** `subtotal` es el precio de `calcularPrecio()` al momento del pedido por la cantidad, y `total` es la suma de los subtotales.
- **CA-14**: **Dado** el esquema de Zod de la entrada, **cuando** recibe `mesaId` ausente o `null`, **entonces** lo acepta: la mesa es opcional.

## Fragmento de SDL

Sin cambios. Esta funcionalidad implementa campos ya definidos:

```graphql
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }

type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Cantidad fuera de 1 a 20 o con decimales | `BAD_USER_INPUT` | La cantidad debe estar entre 1 y 20. | CA-3 a CA-6 |
| Menos de 1 o más de 20 ítems | `BAD_USER_INPUT` | El pedido debe tener entre 1 y 20 ítems. | CA-7, CA-8 |
| Mesa que no es un entero positivo | `BAD_USER_INPUT` | La mesa no es válida. | CA-9 |
| Mesa que no existe | `BAD_USER_INPUT` | La mesa no existe. | CA-9 |
| Producto inexistente, no numérico o dado de baja | `BAD_USER_INPUT` | Uno de los productos del pedido no existe. | CA-10, CA-11 |

Una `cantidad` con decimales escrita en el texto de la operación (no en las
variables) la rechaza el motor con `GRAPHQL_VALIDATION_FAILED`, porque no es un
`Int`. El sitio manda siempre los valores en variables.

## Fuera de alcance

- Consultar el pedido después de crearlo: `specs/005-seguir-pedido`.
- Cambiar el estado del pedido: `specs/006-cola-de-la-barra`.
- El formulario del sitio: se migra en la rama del sitio, con el cliente de `graphql.js`.
- La ruta REST `POST /api/pedidos`: sigue igual (con sus topes de 30 ítems y 50 unidades) hasta que se borre el domingo.

## Supuestos y decisiones

- **No hace falta sesión para pedir.** El sitio no tiene login, igual que en el TP4.
- **`mesaId` es el id de la tabla `mesas`.** Las mesas se cargan en orden del 1 al 12, así que el id coincide con el número que ve el cliente.
- **El pedido ya no guarda el nombre del cliente** ni la mesa como texto: el esquema del enunciado no los tiene. Las columnas `cliente` y `mesa` quedan en `NULL` para los pedidos que entran por GraphQL.
- **El precio de cada ítem se guarda al crear el pedido** (`precio_unitario`): si después cambia el precio del producto, el total del pedido no cambia.
- **Un mismo producto puede venir en dos ítems**: se guardan como dos renglones.
- **La validación de forma es de Zod** (en el resolver) y **la de existencia es del servicio** (mesa y productos en la base). El servicio no lanza errores de GraphQL: devuelve qué faltó y el resolver arma el error.
