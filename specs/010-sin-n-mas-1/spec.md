# Especificación: Sin N+1

**Carpeta**: `specs/010-sin-n-mas-1/`

**Origen**: funcionalidad 10 del enunciado

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "Una consulta que trae 20 pedidos con sus productos y sus mesas no puede hacer una consulta SQL por ítem. Se resuelve con DataLoader, y un test cuenta las consultas a la base para demostrarlo."

## Qué resuelve

En GraphQL cada campo se resuelve por separado. Si `Pedido.items`,
`ItemPedido.producto` y `Pedido.mesa` van a la base cada uno por su cuenta, la
cola de la barra con 20 pedidos de 3 ítems hace más de 100 consultas SQL para
armar una sola pantalla. Con DataLoader, cada relación se trae en una consulta
para todos los pedidos juntos.

## Historias de usuario

### HU-1: La cola de la barra en pocas consultas (P1)

Como barista, quiero que la cola con todos los pedidos, sus ítems y sus mesas
cargue rápido, aunque haya muchos pedidos.

### HU-2: Las mesas con sus pedidos, también (P2)

Como mozo, quiero ver los pedidos de cada mesa sin que el servidor consulte la
base una vez por mesa.

## Criterios de aceptación

La consulta de referencia es:

```graphql
query ColaDeLaBarra {
  pedidos(limit: 20) {
    id
    mesa { numero }
    items { cantidad producto { nombre precio } }
  }
}
```

- **CA-1**: **Dados** 20 pedidos con 3 ítems cada uno y con mesa, **cuando** el personal ejecuta la consulta de referencia, **entonces** el servidor hace como máximo 4 consultas SQL: una de pedidos, una de ítems, una de productos y una de mesas.
- **CA-2**: **Dados** 5 pedidos primero y 20 después, **cuando** se ejecuta la consulta de referencia en cada caso, **entonces** la cantidad de consultas SQL es la misma: no depende de cuántos pedidos haya.
- **CA-3**: **Dados** 20 pedidos que repiten productos, **cuando** se ejecuta la consulta de referencia, **entonces** cada producto se pide a la base una sola vez (los ids llegan sin repetir).
- **CA-4**: **Dado** un loader al que se le piden claves en un orden y la base responde en otro, **cuando** resuelve, **entonces** cada clave recibe lo suyo: cada pedido sus propios ítems, una clave sin fila recibe `null` (o una lista vacía si la relación es una lista).
- **CA-5**: **Dadas** dos peticiones seguidas, **cuando** entre una y otra cambia un producto, **entonces** la segunda ve el cambio: los loaders se crean en cada petición y no guardan nada entre peticiones.
- **CA-6**: **Dados** 20 pedidos repartidos en varias mesas, **cuando** el personal pide `pedidos(limit: 20) { mesa { pedidos(limit: 5) { id } } }`, **entonces** los pedidos de todas las mesas salen en una sola consulta SQL, y cada mesa recibe a lo sumo 5.
- **CA-7**: **Dados** los mismos datos, **cuando** se ejecuta la consulta de referencia, **entonces** la respuesta es la misma que antes de usar los loaders: cada pedido conserva sus ítems, sus productos, sus precios y su mesa.

## Fragmento de SDL

Sin cambios en el esquema: cambia cómo se resuelven campos que ya existen.

```graphql
type Pedido { mesa: Mesa items: [ItemPedido!]! }
type ItemPedido { producto: Producto! }
type Mesa { pedidos(estado: EstadoPedido, limit: Int = 20): [Pedido!]! }
```

## Casos de error

No agrega errores propios. Si un loader falla por un error de la base, el
cliente recibe el `INTERNAL_SERVER_ERROR` genérico (`specs/031`). Los errores de
permisos de estos campos siguen siendo los de `specs/006` y `specs/030`.

## Fuera de alcance

- Quién puede pedir `pedidos` y `Mesa.pedidos`: `specs/006` y `specs/030`. Los loaders no reemplazan ese control: se hace antes de cargar.
- Los límites de profundidad y de costo de la consulta: `specs/027` y `specs/028`.
- Cachear resultados entre peticiones.

## Supuestos y decisiones

- **Un loader por relación**: producto por id, ítems por pedido, mesa por id y pedidos por mesa.
- **Los loaders viven en el contexto** y se crean en cada petición. Una caché compartida entre peticiones mezclaría datos de usuarios distintos y dejaría datos viejos.
- **El producto de un ítem se carga aunque esté dado de baja**: un pedido viejo tiene que seguir mostrando lo que se pidió.
- **`Mesa.pedidos` trae a lo sumo 50 pedidos por mesa** (el máximo de `limit`), los más nuevos primero, y el resolver recorta al `limit` pedido.
- **La cuenta de consultas del test** incluye sólo las que dispara la operación, no las de preparar los datos.
