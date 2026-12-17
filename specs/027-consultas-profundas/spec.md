# Especificación: Consultas profundas

**Carpeta**: `specs/027-consultas-profundas/`

**Origen**: falla 27 del enunciado

**Responsable**: Nacho

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "El esquema tiene un ciclo: `Pedido.mesa` y `Mesa.pedidos`. Una consulta como `pedido { mesa { pedidos { mesa { pedidos { ... } } } } }` puede anidarse sin fin y cada nivel multiplica el trabajo. Corrección esperada: profundidad máxima de 6."

## Qué resuelve

Desde un pedido se llega a su mesa, y desde la mesa a sus pedidos, y desde
cada pedido otra vez a la mesa. Sin un tope, una consulta de pocos cientos de
caracteres obliga al servidor a resolver miles de campos. La consulta se tiene
que rechazar antes de ejecutarse, mirando sólo su forma.

## Historias de usuario

### HU-1: Cortar la consulta antes de ejecutarla (P1)

Como responsable del servidor, quiero que una consulta demasiado profunda se
rechace sin resolver ni un campo, para que no consuma la base.

### HU-2: Que las pantallas sigan andando (P1)

Como barista, quiero que la pantalla de la barra y el menú del sitio sigan
funcionando con el límite puesto.

## Criterios de aceptación

La profundidad de una operación es la cantidad de campos del camino más largo,
contando el campo raíz: `{ pedido(id: 1) { id } }` tiene profundidad 2.

- **CA-1**: **Dada** una consulta de profundidad 7 (`pedido { mesa { pedidos { mesa { pedidos { mesa { numero } } } } } }`), **cuando** llega al servidor, **entonces** responde con un único error con `extensions.code` `GRAPHQL_VALIDATION_FAILED` y el mensaje «La consulta supera la profundidad máxima permitida (6 niveles).», sin `data`.
- **CA-2**: **Dada** esa misma consulta, **cuando** se rechaza, **entonces** no se ejecuta ningún resolver: el servicio de pedidos no recibe ninguna llamada.
- **CA-3**: **Dada** una consulta de profundidad 6 (`pedido { mesa { pedidos { mesa { pedidos { id } } } } }`), **cuando** llega al servidor, **entonces** se ejecuta normalmente.
- **CA-4**: **Dada** una consulta que esconde la profundidad dentro de fragmentos con nombre, **cuando** llega al servidor, **entonces** la profundidad se cuenta igual que si estuviera escrita de corrido y se rechaza si pasa de 6.
- **CA-5**: **Dada** una consulta que esconde la profundidad dentro de fragmentos en línea (`... on Pedido { }`), **cuando** llega al servidor, **entonces** se rechaza igual: el fragmento en línea no suma un nivel, pero sus campos sí.
- **CA-6**: **Dada** una mutación de profundidad 7 (`crearPedido { mesa { pedidos { ... } } }`), **cuando** llega al servidor, **entonces** se rechaza igual que una consulta.
- **CA-7**: **Dadas** la consulta de la pantalla de la barra y la del menú del sitio, **cuando** se validan, **entonces** pasan el límite.
- **CA-8**: **Dada** una consulta de ocho niveles, **cuando** se calcula su profundidad con la función de la regla, **entonces** vale `8` (test unitario sin servidor).

## Fragmento de SDL

Sin cambios: el ciclo `Pedido.mesa` ↔ `Mesa.pedidos` es parte del esquema del
enunciado. Se corrige limitando la consulta, no el esquema.

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Profundidad mayor que 6 | `GRAPHQL_VALIDATION_FAILED` | La consulta supera la profundidad máxima permitida (6 niveles). | CA-1, CA-4 a CA-6 |

El código lo pone Apollo a todo error de una regla de validación; el mensaje es
nuestro, fijo y en castellano. El estado HTTP es 400.

## Fuera de alcance

- Consultas poco profundas pero caras (listas grandes): `specs/028-consultas-costosas`.
- Muchos alias en una misma operación: `specs/026`.
- Quién puede leer `Mesa.pedidos`: `specs/030`.
- La introspección (`__schema`, `__type`): sus campos no cuentan para la profundidad. En producción está apagada (`specs/025`); en desarrollo la usan las herramientas.

## Supuestos y decisiones

- **Regla propia, sin dependencias nuevas.** Son pocas líneas sobre el AST y evitan cambiar `package.json` (que pide reconstruir Docker a los cuatro).
- **Se valida, no se ejecuta.** La regla va en `validationRules`: el motor la corre después de verificar el esquema y antes de ejecutar cualquier resolver.
- **6 niveles** alcanzan de sobra: la consulta más profunda del sitio (la barra) tiene 4.
- **Fragmentos cíclicos**: los rechaza la regla del motor (`NoFragmentCyclesRule`); la nuestra no entra dos veces al mismo fragmento en un camino, así no se cuelga mientras tanto.
