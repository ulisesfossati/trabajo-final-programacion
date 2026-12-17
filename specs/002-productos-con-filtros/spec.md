# Especificación: Catálogo con filtros

**Carpeta**: `specs/002-productos-con-filtros/`

**Origen**: funcionalidad 2 del enunciado (y falla 2 del TP4: inyección SQL en los filtros)

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "`productos(filtro)` filtra por tipo, origen, texto y precio máximo, siempre con consultas parametrizadas. `producto(id)` devuelve null si el producto no existe."

## Qué resuelve

El menú del sitio necesita el catálogo y poder filtrarlo. Hoy lo pide a
`GET /api/productos` con filtros en la URL; pasa a pedirlo a GraphQL, con un
filtro más (precio máximo) y sin reabrir la inyección SQL del TP4.

## Historias de usuario

### HU-1: Ver el menú (P1)

Como cliente, quiero ver los productos disponibles con su variedad y su precio,
para elegir qué pedir.

### HU-2: Filtrar el menú (P1)

Como cliente, quiero filtrar por tipo, por origen, por texto y por precio
máximo, para encontrar rápido lo que busco.

### HU-3: Ver un producto (P2)

Como cliente, quiero consultar un producto por su id, para ver su detalle.

## Criterios de aceptación

- **CA-1**: **Dado** el catálogo inicial, **cuando** se consulta `productos` sin filtro, **entonces** devuelve los 20 productos activos, ordenados por tipo, variedad e id, con `id`, `nombre`, `descripcion`, `tipo`, `tamanio`, `gramosCafe`, `variedad` y `precio`.
- **CA-2**: **Dado** el catálogo inicial, **cuando** se filtra por `tipo: PASTELERIA`, **entonces** devuelve sólo los 2 productos de pastelería, y su `variedad` es `null`.
- **CA-3**: **Dado** el catálogo inicial, **cuando** se filtra por `origen: "Colombia"`, **entonces** devuelve sólo los 6 cafés de Colombia, y su `variedad` trae `nombre` y `descripcion`.
- **CA-4**: **Dado** el catálogo inicial, **cuando** se filtra por `texto: "muffin"`, **entonces** devuelve el Muffin de chocolate: la búsqueda mira el nombre y la descripción y no distingue mayúsculas.
- **CA-5**: **Dado** el catálogo inicial, **cuando** se filtra por `precioMax: 3000`, **entonces** devuelve sólo los productos cuyo `precio` es menor o igual a 3000, y ese precio es el de `calcularPrecio()`.
- **CA-6**: **Dado** el catálogo inicial, **cuando** se combinan filtros (`tipo: EXPRESO`, `origen: "Brasil"`, `precioMax: 6000`), **entonces** devuelve sólo los productos que cumplen todos a la vez.
- **CA-7**: **Dado** un filtro que no coincide con nada (`origen: "Marte"`), **cuando** se consulta, **entonces** devuelve una lista vacía, sin error.
- **CA-8**: **Dado** un producto dado de baja, **cuando** se consulta `productos`, **entonces** no aparece.
- **CA-9**: **Dado** un `texto` con un intento de inyección (`' OR '1'='1`), **cuando** se consulta, **entonces** se busca como texto literal: devuelve una lista vacía, sin error y sin traer todo el catálogo.
- **CA-10**: **Dado** un `texto` con los comodines `%` o `_`, **cuando** se consulta, **entonces** se buscan como caracteres literales: `texto: "%"` no devuelve todo el catálogo.
- **CA-11**: **Dado** un `texto` vacío, de sólo espacios o de más de 60 caracteres, **cuando** se consulta, **entonces** responde `BAD_USER_INPUT`.
- **CA-12**: **Dado** un `precioMax` negativo, **cuando** se consulta, **entonces** responde `BAD_USER_INPUT`.
- **CA-13**: **Dado** un `origen` vacío o de más de 40 caracteres, **cuando** se consulta, **entonces** responde `BAD_USER_INPUT`.
- **CA-14**: **Dado** un `limit` menor que 1 o mayor que 50, **cuando** se consulta, **entonces** responde `BAD_USER_INPUT`; con `limit: 5` devuelve a lo sumo 5 productos.
- **CA-15**: **Dada** cualquier entrada inválida, **cuando** la API responde el error, **entonces** el mensaje no contiene el valor que mandó el cliente.
- **CA-16**: **Dado** un id que existe, **cuando** se consulta `producto(id)`, **entonces** devuelve ese producto con los mismos campos que en la lista.
- **CA-17**: **Dado** un id que no existe, que no es un número (`"abc"`, `"1; DROP TABLE productos"`) o que es de un producto dado de baja, **cuando** se consulta `producto(id)`, **entonces** devuelve `null`, sin error.
- **CA-18**: **Dado** el catálogo inicial, **cuando** se consulta `variedades`, **entonces** devuelve Brasil, Colombia y Etiopía, en ese orden, cada una con su descripción.
- **CA-19**: **Dado** un visitante sin sesión, **cuando** consulta `productos`, `producto` o `variedades`, **entonces** obtiene los datos: el catálogo es público.

## Fragmento de SDL

Ya está en el esquema de la base (`specs/000-base-graphql`). Esta funcionalidad
implementa:

```graphql
type Variedad { nombre: String! descripcion: String! }

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  descripcion: String!
  tamanio: String
  gramosCafe: Int
  variedad: Variedad
  precio: Int!
}

input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }

type Query {
  productos(filtro: FiltroProductos, limit: Int = 20): [Producto!]!
  producto(id: ID!): Producto
  variedades: [Variedad!]!
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| `texto` vacío o de más de 60 caracteres | `BAD_USER_INPUT` | El texto de búsqueda debe tener entre 1 y 60 caracteres. | CA-11 |
| `precioMax` negativo | `BAD_USER_INPUT` | El precio máximo no puede ser negativo. | CA-12 |
| `origen` vacío o de más de 40 caracteres | `BAD_USER_INPUT` | El origen debe tener entre 1 y 40 caracteres. | CA-13 |
| `limit` fuera de 1 a 50 | `BAD_USER_INPUT` | El límite debe estar entre 1 y 50. | CA-14 |
| `producto(id)` con un id que no existe | no es un error | devuelve `null` | CA-17 |

## Fuera de alcance

- El campo `precio`: su regla está en `specs/003-precio-calculado`.
- Alta, edición y baja de productos (`specs/009`).
- Cargar productos de a muchos sin N+1 desde un pedido (`specs/010-sin-n-mas-1`).
- El menú del sitio que consume esta consulta.

## Supuestos y decisiones

- **Un filtro que no coincide con nada devuelve una lista vacía**, no un error: buscar algo que no hay es un resultado válido.
- **El precio máximo se filtra con `calcularPrecio()`, no en SQL.** Escribir la fórmula en la consulta sería recalcular el precio en un segundo lugar, que es justo lo que prohíbe la funcionalidad 3. El catálogo activo es chico, así que filtrar en el servicio no cuesta.
- **`producto(id)` de un producto dado de baja devuelve `null`**: para el público, dejó de existir. Los pedidos viejos lo siguen mostrando porque lo cargan por otro camino (`specs/010`).
- **`origen` se compara exacto** con el nombre de la variedad, como hacía el TP4.
- El catálogo inicial tiene exactamente 20 productos y `limit` vale 20 por defecto: el menú pide `limit: 50` para no quedarse corto si el panel suma productos.
