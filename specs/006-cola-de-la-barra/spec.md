# Especificación: Cola de la barra

**Carpeta**: `specs/006-cola-de-la-barra/`

**Origen**: funcionalidad 6 del enunciado

**Responsable**: Nacho

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "`pedidos(estado)` lista los pedidos para el personal (barista, mozo y admin). `cambiarEstadoPedido` mueve un pedido por su ciclo: `PENDIENTE` → `EN_PREPARACION` → `LISTO` → `ENTREGADO`, y `CANCELADO` sólo desde `PENDIENTE`. Lo pueden usar barista y admin."

## Qué resuelve

Hoy cualquier visitante puede listar todos los pedidos y ponerles cualquier
estado por REST. En GraphQL la cola es sólo del personal, y el estado de un
pedido sólo avanza por su ciclo: no se puede saltear un paso, volver atrás ni
revivir un pedido entregado o cancelado.

## Historias de usuario

### HU-1: Ver la cola (P1)

Como barista, quiero ver los pedidos pendientes y en preparación en el orden en
que llegaron, para prepararlos en ese orden.

### HU-2: Avanzar un pedido (P1)

Como barista, quiero marcar un pedido como en preparación, listo o entregado,
para que el resto del personal y el cliente sepan en qué está.

### HU-3: El mozo mira, no toca (P2)

Como mozo, quiero ver la cola para saber qué está listo para llevar, sin poder
cambiar estados.

## Criterios de aceptación

### Transiciones

- **CA-1**: **Dado** un pedido `PENDIENTE`, **cuando** pasa a `EN_PREPARACION`, después a `LISTO` y después a `ENTREGADO`, **entonces** cada paso se acepta.
- **CA-2**: **Dado** un pedido `PENDIENTE`, **cuando** pasa a `CANCELADO`, **entonces** se acepta.
- **CA-3**: **Dado** un pedido `PENDIENTE`, **cuando** se intenta pasarlo directo a `LISTO` o a `ENTREGADO` (saltear un paso), **entonces** se rechaza.
- **CA-4**: **Dado** un pedido `LISTO`, **cuando** se intenta volverlo a `EN_PREPARACION` o a `PENDIENTE` (volver atrás), **entonces** se rechaza.
- **CA-5**: **Dado** un pedido `EN_PREPARACION` o `LISTO`, **cuando** se intenta cancelarlo, **entonces** se rechaza.
- **CA-6**: **Dado** un pedido `ENTREGADO` o `CANCELADO`, **cuando** se intenta pasarlo a cualquier estado, **entonces** se rechaza.
- **CA-7**: **Dado** un pedido en cualquier estado, **cuando** se intenta pasarlo al mismo estado, **entonces** se rechaza.

### Consultar la cola

- **CA-8**: **Dado** un barista, un mozo o un admin, **cuando** pide `pedidos(estado: PENDIENTE)`, **entonces** recibe sólo pedidos `PENDIENTE`, en orden de llegada (el más viejo primero).
- **CA-9**: **Dado** un visitante sin sesión, **cuando** pide `pedidos`, **entonces** responde `UNAUTHENTICATED`.
- **CA-10**: **Dado** un cliente con sesión, **cuando** pide `pedidos`, **entonces** responde `FORBIDDEN`.
- **CA-11**: **Dado** el personal, **cuando** pide `pedidos(mesaId: 4)`, **entonces** recibe sólo los pedidos de esa mesa.
- **CA-12**: **Dado** el personal, **cuando** pide `pedidos(limit: 2)`, **entonces** recibe a lo sumo 2; **y** con un `limit` fuera de 1 a 50 en las variables responde `BAD_USER_INPUT`.

### Cambiar el estado

- **CA-13**: **Dado** un barista o un admin y un pedido `PENDIENTE`, **cuando** ejecuta `cambiarEstadoPedido(id, EN_PREPARACION)`, **entonces** devuelve el pedido con el estado nuevo, y `pedido(id)` lo muestra así.
- **CA-14**: **Dado** un mozo, **cuando** ejecuta `cambiarEstadoPedido`, **entonces** responde `FORBIDDEN` y el pedido no cambia.
- **CA-15**: **Dado** un visitante sin sesión, **cuando** ejecuta `cambiarEstadoPedido`, **entonces** responde `UNAUTHENTICATED`; **y** un cliente con sesión recibe `FORBIDDEN`.
- **CA-16**: **Dada** una transición rechazada por CA-3 a CA-7, **cuando** un barista la pide, **entonces** responde `BAD_USER_INPUT` con el mensaje «El pedido no puede pasar a ese estado.» y el pedido no cambia.
- **CA-17**: **Dado** un id que no existe (o no es un número), **cuando** un barista ejecuta `cambiarEstadoPedido`, **entonces** responde `NOT_FOUND` con el mensaje «El pedido no existe.».

## Fragmento de SDL

Sin cambios. Esta funcionalidad implementa campos ya definidos:

```graphql
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }

type Query {
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 20): [Pedido!]!     # BARISTA, MOZO, ADMIN
}

type Mutation {
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!                # BARISTA, ADMIN
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Sin sesión | `UNAUTHENTICATED` | Necesitás iniciar sesión. | CA-9, CA-15 |
| Rol que no alcanza | `FORBIDDEN` | No tenés permisos para esta operación. | CA-10, CA-14, CA-15 |
| `limit` fuera de 1 a 50 | `BAD_USER_INPUT` | El límite debe estar entre 1 y 50. | CA-12 |
| `mesaId` que no es un entero positivo | `BAD_USER_INPUT` | La mesa no es válida. | CA-11 |
| Transición no permitida | `BAD_USER_INPUT` | El pedido no puede pasar a ese estado. | CA-16 |
| Pedido que no existe | `NOT_FOUND` | El pedido no existe. | CA-17 |

Un estado que no es del enum lo rechaza el motor con `GRAPHQL_VALIDATION_FAILED`.

## Fuera de alcance

- La pantalla de la barra (`barra.html`): se arma en su propia rama sobre estas dos operaciones.
- DataLoader para los ítems y las mesas de la cola: `specs/010-sin-n-mas-1`.
- La ruta REST `PATCH /api/pedidos/:id/estado`: sigue igual hasta que se borre el domingo.

## Supuestos y decisiones

- **Las reglas del ciclo viven en una función pura del servicio**, `puedeCambiarEstado(desde, hacia)`, que trabaja con los valores internos (`abierto`, `preparando`, `listo`, `entregado`, `cancelado`). Así se prueba sin base de datos.
- **La cola va en orden de llegada** (el pedido más viejo primero): es el orden en que se preparan.
- **El cambio es atómico**: el `UPDATE` exige que el pedido siga en el estado que se leyó. Si dos baristas tocan el mismo pedido a la vez, el segundo recibe el error de transición en lugar de pisar al primero.
- **Un id que no es un número responde `NOT_FOUND`**, como cualquier id que no existe en una mutación (decisión del grupo).
