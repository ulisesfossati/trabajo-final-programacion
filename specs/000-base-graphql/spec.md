# Especificación: Base GraphQL

**Carpeta**: `specs/000-base-graphql/`

**Origen**: requisitos técnicos del enunciado (servidor, tipos generados, estructura y entorno de test). Es la base común de las 10 funcionalidades y de las fallas 25 a 32.

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "Montar Apollo Server 4 sobre el Express del TP4, con el esquema completo, los tipos generados y los helpers compartidos, para que cada integrante sólo tenga que escribir sus resolvers."

## Qué resuelve

Hoy la API es sólo REST. Antes de migrar una sola funcionalidad hace falta un
endpoint GraphQL andando, el esquema acordado entre los cuatro y las piezas que
todos comparten: contexto, permisos, errores y entorno de test. Sin esa base,
cada rama inventaría la suya y los PRs chocarían.

## Historias de usuario

### HU-1: Endpoint y esquema (P1)

Como integrante del grupo, quiero un `POST /graphql` con el esquema completo y
los tipos generados, para escribir mis resolvers sin tocar archivos de otros.

### HU-2: Permisos y errores compartidos (P1)

Como integrante del grupo, quiero un solo lugar para controlar el rol y para
armar los errores, para que todas las operaciones respondan igual.

### HU-3: Datos conocidos para los E2E (P2)

Como quien escribe los recorridos E2E, quiero `resetear` y `sembrar` en el
entorno de test, para que cada test arranque siempre con los mismos datos.

## Criterios de aceptación

- **CA-1**: **Dado** el servidor levantado, **cuando** llega un `POST /graphql` con `{ __typename }` y `Content-Type: application/json`, **entonces** responde 200 y `data.__typename` es `"Query"`.
- **CA-2**: **Dado** el esquema de producción, **cuando** se listan los campos de `Query` y de `Mutation`, **entonces** están todas las operaciones del esquema de referencia del enunciado y los agregados de esta especificación, y no están `resetear` ni `sembrar`.
- **CA-3**: **Dada** una petición sin cookie de sesión, **cuando** se arma el contexto, **entonces** `usuario` es `null` y `loaders` existe.
- **CA-4**: **Dada** una petición con la cookie de una sesión vigente, **cuando** se arma el contexto, **entonces** `usuario` tiene el `id`, el `username` y el `rol` de esa sesión.
- **CA-5**: **Dado** un contexto sin usuario, **cuando** se llama a `requiereSesion`, **entonces** lanza un error con `extensions.code = "UNAUTHENTICATED"` y el mensaje «Necesitás iniciar sesión.».
- **CA-6**: **Dado** un contexto con usuario, **cuando** se llama a `requiereSesion`, **entonces** devuelve ese usuario.
- **CA-7**: **Dado** un contexto sin usuario, **cuando** se llama a `requiereRol('admin')`, **entonces** lanza `UNAUTHENTICATED`.
- **CA-8**: **Dado** un usuario con rol `cliente`, **cuando** se llama a `requiereRol('admin', 'barista')`, **entonces** lanza `FORBIDDEN` con el mensaje «No tenés permisos para esta operación.».
- **CA-9**: **Dado** un usuario con rol `barista`, **cuando** se llama a `requiereRol('admin', 'barista')`, **entonces** devuelve ese usuario.
- **CA-10**: **Dado** un esquema de Zod y una entrada que no lo cumple, **cuando** se valida con `validar`, **entonces** lanza `BAD_USER_INPUT` con un mensaje en castellano que nombra el campo y no incluye el valor recibido.
- **CA-11**: **Dado** un esquema de Zod y una entrada válida, **cuando** se valida con `validar`, **entonces** devuelve los datos ya tipados.
- **CA-12**: **Dado** cada helper de `errores.ts` (`errorDeEntrada`, `noEncontrado`, `noAutenticado`, `sinPermiso`, `demasiadosIntentos`), **cuando** se lo llama, **entonces** devuelve un `GraphQLError` con su `extensions.code` (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`).
- **CA-13**: **Dado** el esquema, **cuando** se resuelve un enum, **entonces** la API muestra los valores del enunciado y el código recibe los valores internos del TP4: `EXPRESO` ↔ `espresso`, `FILTRADO` ↔ `filtrado`, `PASTELERIA` ↔ `pasteleria`; `ADMIN` ↔ `admin`, `BARISTA` ↔ `barista`, `MOZO` ↔ `mozo`, `CLIENTE` ↔ `cliente`; `PENDIENTE` ↔ `abierto`, `EN_PREPARACION` ↔ `preparando`, `LISTO` ↔ `listo`, `ENTREGADO` ↔ `entregado`, `CANCELADO` ↔ `cancelado`.
- **CA-14**: **Dado** `NODE_ENV=test`, **cuando** se arma el esquema, **entonces** `Mutation` tiene `resetear` y `sembrar`.
- **CA-15**: **Dado** un `NODE_ENV` distinto de `test`, **cuando** se pide `mutation { resetear }` o `mutation { sembrar }`, **entonces** la respuesta es un error de validación (`GRAPHQL_VALIDATION_FAILED`) y no se toca la base.
- **CA-16**: **Dado** `NODE_ENV=test`, **cuando** se ejecuta `resetear`, **entonces** borra los pedidos con sus ítems, las reseñas, los productos que no son del catálogo inicial y los usuarios que no son los iniciales, cierra todas las sesiones y devuelve `true`.
- **CA-17**: **Dado** `NODE_ENV=test`, **cuando** se ejecuta `sembrar`, **entonces** quedan cargados el catálogo inicial, las mesas 1 a 12 y los usuarios iniciales, y devuelve `true`.
- **CA-18**: **Dado** el repositorio con la base GraphQL, **cuando** se corren `npm test`, `npm run test:seguridad` y `npm run check:security`, **entonces** terminan en verde igual que en `entrega-tp4`: no se rompe ni se borra ningún test del TP4.
- **CA-19**: **Dado** un `GET /graphql?query={__typename}` con un `Content-Type` que no es `application/json` (`message/http`, `text/plain`), **cuando** llega al servidor, **entonces** responde 415 con `BAD_USER_INPUT` y el mensaje «El tipo de contenido no está permitido.», y Apollo no ejecuta la consulta.
- **CA-20**: **Dado** un `GET /graphql?query={__typename}` con `Content-Type: application/json`, con o sin `charset`, **cuando** llega al servidor, **entonces** responde 200 y `data.__typename` es `"Query"`. Un `GET` sin `Content-Type` sigue en manos de `csrfPrevention`, igual que antes.

## Fragmento de SDL

El esquema completo. Lo que no está en el esquema de referencia del enunciado
está marcado con `# agregado`.

```graphql
enum TipoProducto { EXPRESO FILTRADO PASTELERIA }
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
enum Rol { ADMIN BARISTA MOZO CLIENTE }

type Variedad { nombre: String! descripcion: String! }

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  descripcion: String!        # agregado: lo muestra el menú
  tamanio: String
  gramosCafe: Int
  variedad: Variedad
  precio: Int!                # resultado de calcularPrecio(), en pesos
}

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

type Resena { id: ID! autor: String! texto: String! puntaje: Int! creadaEn: String! }

type Usuario {
  id: ID!
  usuario: String!
  nombre: String              # agregado: lo muestra el panel
  rol: Rol!
}

type ReporteOrigen { origen: String! unidades: Int! facturado: Int! }

# agregado: resumen del panel (hoy son cuatro endpoints REST)
type ProductoMasVendido { producto: Producto! unidades: Int! }
type UnidadesPorTipo { tipo: TipoProducto! unidades: Int! }
type ResumenDeVentas {
  facturado: Int!
  pedidos: Int!
  ticketPromedio: Int!
  masVendido: ProductoMasVendido
  unidadesPorTipo: [UnidadesPorTipo!]!
}

input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }

# agregado: alta y edición de productos del panel
input ProductoInput {
  nombre: String!
  tipo: TipoProducto!
  origen: String
  tamanio: String
  gramosCafe: Int
  precioBase: Int!
  descripcion: String
}

type Query {
  productos(filtro: FiltroProductos, limit: Int = 20): [Producto!]!
  producto(id: ID!): Producto
  variedades: [Variedad!]!                                                    # agregado
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 20): [Pedido!]!     # BARISTA, MOZO, ADMIN
  resenas(limit: Int = 20): [Resena!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!           # ADMIN
  resumenDeVentas: ResumenDeVentas!                                           # ADMIN, agregado
  usuarios(limit: Int = 20): [Usuario!]!                                      # ADMIN
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  crearPedido(input: NuevoPedidoInput!): Pedido!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!                # BARISTA, ADMIN
  crearResena(texto: String!, puntaje: Int!): Resena!                         # usuario logueado
  eliminarResena(id: ID!): Resena!                                            # ADMIN, agregado
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!                             # ADMIN
  cambiarContrasena(nueva: String!): Boolean!                                 # ADMIN, agregado
  crearProducto(input: ProductoInput!): Producto!                             # ADMIN, agregado
  actualizarProducto(id: ID!, input: ProductoInput!): Producto!               # ADMIN, agregado
  eliminarProducto(id: ID!): Producto!                                        # ADMIN, agregado
  probarConexion(host: String!): Boolean!                                     # ADMIN
}
```

Sólo con `NODE_ENV=test` (`src/graphql/schema.test.graphql`):

```graphql
extend type Mutation {
  resetear: Boolean!
  sembrar: Boolean!
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Operación que exige sesión, sin sesión | `UNAUTHENTICATED` | Necesitás iniciar sesión. | CA-5, CA-7 |
| Hay sesión, pero el rol no alcanza | `FORBIDDEN` | No tenés permisos para esta operación. | CA-8 |
| Entrada que no pasa la validación de Zod | `BAD_USER_INPUT` | El del esquema de Zod: nombra el campo, no repite el valor | CA-10 |
| `resetear` o `sembrar` fuera del entorno de test | `GRAPHQL_VALIDATION_FAILED` | El del motor: el campo no existe en el esquema | CA-15 |
| `GET /graphql` con un `Content-Type` que no es `application/json` | `BAD_USER_INPUT` (HTTP 415) | El tipo de contenido no está permitido. | CA-19 |

## Fuera de alcance

- Los resolvers de cada funcionalidad: quedan vacíos, uno por archivo, para su responsable (`specs/001` a `010`).
- Las reglas de `seguridad.ts` (profundidad, costo, alias y `formatError`): queda el archivo con los cuatro bloques vacíos (`specs/026`, `027`, `028` y `031`).
- Introspección y Sandbox (`specs/025`), batching (`specs/029`) y tamaño de la petición (`specs/032`).
- La base en memoria para `npm test` sin Docker y la migración de los tests del TP4 a Vitest.
- Borrar las rutas REST: siguen andando hasta que el front termine de migrar.

## Supuestos y decisiones

- **Los valores internos no cambian.** La base y los servicios siguen usando `abierto`, `preparando`, `espresso`, `admin`. La traducción a los enums del esquema vive en un solo archivo. Motivo: los tests del TP4 comparan contra esos valores y tienen que seguir en verde sin tocarlos.
- **Las mesas son una tabla nueva** (`mesas`, numeradas del 1 al 12) y `pedidos.mesa_id` es opcional. La columna de texto `pedidos.mesa` queda mientras exista la API REST. Como la app no puede cambiar el esquema de la base (falla 24), el cambio va en `docker/initdb/` y pide recrear el volumen local.
- **`limit` en todas las listas**, con 20 por defecto. El máximo de 50 lo hace cumplir cada lista (`specs/028`).
- **`resetear` no borra el catálogo ni los usuarios iniciales**: así los ids de los productos no cambian entre tests. La app no puede reiniciar las secuencias (falla 24), por lo que los ids de los pedidos siguen creciendo: los E2E no dependen de un id fijo.
- **`sembrar` no pisa cambios** hechos sobre los productos o usuarios iniciales: los E2E no editan el catálogo inicial.
- **El archivo de tipos generado se sube al repositorio**, para que `npm run typecheck` ande sin un paso previo.
- **Apollo 4 tiene un aviso sin parche** ([GHSA-9q82-xgwf-vj6h](https://github.com/advisories/GHSA-9q82-xgwf-vj6h), agregado el 19/12). Un error de un navegador de 2025 deja que una página ajena mande, con la cookie del usuario, un `GET /graphql` con `Content-Type: message/…` sin el paso previo de CORS, y `csrfPrevention` lo deja pasar. No ejecuta mutaciones, pero por los tiempos de respuesta se puede adivinar si un campo vuelve en `null` o cuántos elementos trae una lista. Se vio a mano el 19/12: ese `GET` respondía 200 con los datos. El parche está en Apollo 5.5 y el enunciado pide Apollo 4, así que se copia la regla del parche en un middleware: un `GET` a `/graphql` sólo pasa sin `Content-Type` o con `application/json`. Nuestro front usa siempre `POST` con `application/json`.
