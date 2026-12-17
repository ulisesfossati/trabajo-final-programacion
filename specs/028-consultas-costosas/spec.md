# Especificación: Consultas costosas

**Carpeta**: `specs/028-consultas-costosas/`

**Origen**: falla 28 del enunciado

**Responsable**: Nacho

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "Una consulta poco profunda pero con listas grandes, como `pedidos(limit: 500) { items { producto { ... } } }`, trae miles de filas. Corrección esperada: un costo por operación (cada campo suma, cada lista multiplica por su `limit`) con un tope, y `limit` con un máximo de 50 en todas las listas."

## Qué resuelve

El límite de profundidad (`specs/027`) no alcanza: tres niveles de listas de 50
ya son 125.000 objetos. Hay que estimar el trabajo de cada operación antes de
ejecutarla y rechazar las que pasan un tope, y que ninguna lista se pueda pedir
de más de 50 elementos.

## Historias de usuario

### HU-1: Rechazar la consulta cara antes de ejecutarla (P1)

Como responsable del servidor, quiero que una operación cuyo costo estimado
pasa el tope se rechace sin tocar la base.

### HU-2: Listas acotadas (P1)

Como responsable del servidor, quiero que ninguna lista se pueda pedir con un
`limit` mayor que 50, lo mande quien lo mande.

### HU-3: Las pantallas siguen andando (P1)

Como barista, quiero que la pantalla de la barra (dos listas en una sola
consulta) y el menú del sitio pasen el tope con margen.

## Criterios de aceptación

El costo de una operación se calcula así:

- cada campo suma 1;
- un campo que devuelve una lista multiplica el costo de su selección por su `limit`: el que viene en la consulta, el de las variables o, si no viene, el valor por defecto del esquema (20);
- una lista sin argumento `limit` (`items`, `variedades`, `unidadesPorTipo`, `reportePorOrigen`) multiplica por 20, el tope de ítems de un pedido;
- los fragmentos y los alias suman como si estuvieran escritos de corrido; los campos de introspección (`__typename`, `__schema`) no suman.

El tope es **5000**.

- **CA-1**: **Dada** la consulta `{ pedidos(limit: 2) { id items { cantidad } } }`, **cuando** se calcula su costo, **entonces** vale `1 + 2 × (1 + (1 + 20 × 1))` = `45` (test unitario sin servidor).
- **CA-2**: **Dada** una operación cuyo costo pasa de 5000, **cuando** llega al servidor, **entonces** responde con un único error con `extensions.code` `TOO_MANY_REQUESTS` y el mensaje «La consulta es demasiado costosa. Pedí menos campos o listas más chicas.», sin `data` y con estado HTTP 400.
- **CA-3**: **Dada** esa misma operación, **cuando** se rechaza, **entonces** no se ejecuta ningún resolver.
- **CA-4**: **Dada** una consulta con `limit: 500` en cualquier lista, escrito en la consulta o en las variables, **cuando** llega al servidor, **entonces** responde `BAD_USER_INPUT` con el mensaje «El límite debe estar entre 1 y 50.», sin ejecutar nada.
- **CA-5**: **Dada** una consulta con `limit: 0` o negativo, **cuando** llega al servidor, **entonces** se rechaza igual que CA-4.
- **CA-6**: **Dada** una consulta que repite la misma lista con alias, **cuando** se calcula su costo, **entonces** cada alias suma su parte: cinco alias cuestan cinco veces lo mismo.
- **CA-7**: **Dada** una consulta que esconde listas dentro de fragmentos, **cuando** se calcula su costo, **entonces** vale lo mismo que escrita de corrido.
- **CA-8**: **Dadas** la consulta de la pantalla de la barra (dos alias de `pedidos` con sus ítems y su mesa) y la del menú del sitio, **cuando** llegan al servidor, **entonces** pasan el tope y se ejecutan.
- **CA-9**: **Dada** una consulta de costo cercano al tope pero por debajo (`pedidos(limit: 50) { id items { cantidad producto { nombre } } }`), **cuando** llega al servidor, **entonces** se ejecuta.

## Fragmento de SDL

Sin cambios: todas las listas que crecen con los datos ya tienen `limit` con 20
por defecto.

```graphql
productos(filtro: FiltroProductos, limit: Int = 20): [Producto!]!
pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 20): [Pedido!]!
resenas(limit: Int = 20): [Resena!]!
usuarios(limit: Int = 20): [Usuario!]!
type Mesa { pedidos(estado: EstadoPedido, limit: Int = 20): [Pedido!]! }
```

## Casos de error

| Caso | Estado HTTP | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|---|
| Costo mayor que 5000 | 400 | `TOO_MANY_REQUESTS` | La consulta es demasiado costosa. Pedí menos campos o listas más chicas. | CA-2 |
| `limit` fuera de 1 a 50 | 400 | `BAD_USER_INPUT` | El límite debe estar entre 1 y 50. | CA-4, CA-5 |

## Fuera de alcance

- La profundidad: `specs/027`. Las dos reglas se complementan.
- Los alias como ataque propio (el mismo campo pedido muchas veces): `specs/026`. Acá sólo suman al costo.
- Varias operaciones en una petición: `specs/029`.
- Un límite por usuario o por minuto: el costo se mide por operación.

## Supuestos y decisiones

- **Se calcula con las variables, antes de ejecutar.** Un `limit: $n` sólo se conoce con las variables, que las reglas de validación no ven. Por eso el cálculo va en un plugin de Apollo (`didResolveOperation`), que corre después de validar y antes de ejecutar, y tiene el documento, la operación y las variables.
- **`TOO_MANY_REQUESTS`** es el código acordado para esta falla. Va con HTTP 400: es la consulta la que está mal, no la frecuencia.
- **5000** de tope: la barra cuesta unos 2650 y el menú con 50 productos unos 400. Una lista de 50 pedidos con ítems y productos (CA-9) cuesta unos 3350. Dos listas anidadas de 50 (`pedidos { mesa { pedidos } }`) ya lo pasan.
- **Cada lista valida su `limit` también en su resolver** con Zod. El plugin es la red común; el resolver es la segunda capa. Los dos usan el mismo mensaje que `specs/005` y `specs/006`, «El límite debe estar entre 1 y 50.»: quien llama ve lo mismo sin importar qué capa lo cortó.
- **El plugin se registra en `servidor.ts`** con `plugins: pluginsDeSeguridad`, que se exporta desde `seguridad.ts`: es una línea en el archivo de la base, avisada al grupo.
