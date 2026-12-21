# Especificación: Autorización por campo en relaciones públicas

**Carpeta**: `specs/030-autorizacion-por-campo/`

**Origen**: Falla #30 del enunciado

**Responsable**: Ramiro

**Creada**: 2026-12-20

**Estado**: Borrador

**Pedido**: "Proteger el campo `Mesa.pedidos` con control de rol para que no se puedan listar los pedidos de una mesa a través de la query pública `pedido(id)`."

## Qué resuelve

La consulta `pedido(id)` es pública para que un cliente pueda seguir su propio pedido. Sin embargo, el tipo `Pedido` expone `mesa`, y el tipo `Mesa` expone `pedidos`. Sin autorización a nivel de campo en `Mesa.pedidos`, cualquier usuario anónimo o con rol `CLIENTE` puede pedir `pedido(id: "1") { mesa { pedidos { id total } } }` y acceder a todos los pedidos de esa mesa.

## Historias de usuario

### HU-1: Proteger `Mesa.pedidos` por rol (P1)

Como responsable de seguridad, quiero que el campo `Mesa.pedidos` exija sesión y un rol autorizado (`BARISTA`, `MOZO` o `ADMIN`) para impedir la fuga de información de otros pedidos desde una query pública.

### HU-2: Mantener pública la información básica de la mesa (P2)

Como cliente que sigue su pedido, quiero poder consultar `pedido(id) { mesa { numero } }` sin sesión para ver el número de mesa de mi pedido.

## Criterios de aceptación

- **CA-1**: **Dado** un cliente sin sesión (anónimo), **cuando** consulta `pedido(id: "1") { mesa { pedidos { id total } } }`, **entonces** el campo `pedidos` devuelve un error `UNAUTHENTICATED` y no expone los pedidos.
- **CA-2**: **Dado** un usuario autenticado con rol `CLIENTE`, **cuando** consulta `pedido(id: "1") { mesa { pedidos { id total } } }`, **entonces** el campo `pedidos` devuelve un error `FORBIDDEN`.
- **CA-3**: **Dado** un usuario autenticado con rol `BARISTA`, `MOZO` o `ADMIN`, **cuando** consulta `pedido(id: "1") { mesa { pedidos { id total } } }`, **entonces** la consulta se resuelve sin errores y devuelve los pedidos de la mesa.
- **CA-4**: **Dado** un cliente sin sesión (anónimo), **cuando** consulta `pedido(id: "1") { mesa { numero } }`, **entonces** responde con el número de mesa sin errores.

## Fragmento de SDL

```graphql
# La falla #30 no modifica src/graphql/schema.graphql.
# Se resuelve agregando `requiereRol` en el resolver de `Mesa.pedidos`.
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Anónimo pidiendo `Mesa.pedidos` | `UNAUTHENTICATED` | `Necesitás iniciar sesión.` | CA-1 |
| `CLIENTE` pidiendo `Mesa.pedidos` | `FORBIDDEN` | `No tenés permisos para esta operación.` | CA-2 |

## Fuera de alcance

- La reflexión escrita de la falla #30 en `SEGURIDAD-GRAPHQL.md` se agrega al cerrar la implementación.

## Supuestos y decisiones

- El control de autorización vive directamente en el resolver `Mesa.pedidos` llamando a `requiereRol(ctx, 'barista', 'mozo', 'admin')` (o el conjunto de roles que acepte el helper `requiereRol`).