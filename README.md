# ☕ Cafetería Origen — proyecto didáctico de Ciberseguridad

> Sitio web + API de una cafetería de especialidad **deliberadamente vulnerable**,
> para el práctico de **Redes y Seguridad (Programación IV)**.
>
> La historia es la de **Valentina**, que abrió una cafetería de especialidad y
> necesita ordenar los pedidos que hoy anota en un cuaderno.

El proyecto **funciona**: la web anda, la API responde, los pedidos se calculan
y los tests pasan. Sobre esa base hay **fallas de seguridad reales** (OWASP Top 10)
que los alumnos tienen que encontrar, observar, explicar y corregir.

En este repositorio esas fallas ya están corregidas: las 24 del TP4 y las 8
propias de GraphQL (25 a 32) que trajo el trabajo final. Cada una tiene un test
que la cubre.

---

## Trabajo final: API GraphQL

La API se migró de REST a GraphQL en `POST /graphql` (Apollo Server 4 sobre el
mismo Express). Del REST del TP4 queda una sola ruta, la subida de imágenes del
panel (`POST /api/admin/imagenes`), porque GraphQL no transporta archivos.

- **Especificaciones**: con [Spec-Kit](https://github.com/github/spec-kit), en
  `specs/NNN-nombre/` (`spec.md`, `plan.md` y `tasks.md`). La base común es
  `specs/000-base-graphql/`.
- **Seguridad**: [`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md) cuenta las fallas
  25 a 32: qué es cada una, cómo se observó, cómo se corrigió y qué test la cubre.
- **REST contra GraphQL**: [`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md) compara las
  dos versiones con las peticiones y los bytes medidos en cada pantalla.
- **Tipos**: `src/graphql/schema.graphql` es la única fuente de verdad. Después
  de cambiarlo se regeneran los tipos y se sube `src/graphql/tipos.generados.ts`
  en el mismo commit:

  ```bash
  docker compose exec app npm run codegen
  ```

| Nivel de tests | Comando |
|---|---|
| Unitarios, resolvers e integración (Vitest) | `docker compose exec app npm test` |
| Seguridad (batería del TP4 y fallas 25 a 32) | `docker compose exec app npm run test:seguridad` |
| Análisis estático de seguridad | `docker compose exec app npm run check:security` |
| Tipos | `docker compose exec app npm run typecheck` |
| E2E (Playwright, en la máquina: levanta su propio servidor) | `npm run test:e2e` |

> **Hay que recrear el volumen de la base una vez.** La tabla `mesas` se crea en
> `docker/initdb/`, que sólo corre con el volumen vacío:
> `docker compose down -v && docker compose up -d --build`.
> **Esto borra los datos locales.**

### Cliente del front

`src/public/js/graphql.js` es el único archivo del sitio que hace `fetch`. Las
pantallas definen sus operaciones como constantes con nombre y mandan los
valores del usuario en `variables`, nunca pegados en el texto de la operación:

```js
var CREAR_PEDIDO = 'mutation CrearPedido($input: NuevoPedidoInput!) {' +
  ' crearPedido(input: $input) { id total } }';

consultar(CREAR_PEDIDO, { input: { mesaId: mesaId, items: items } })
  .then(function (data) {
    mostrarConfirmacion(data.crearPedido);
  })
  .catch(function (error) {
    // El carrito no se toca: el pedido se puede corregir y reintentar.
    aviso.textContent = error.message;
    if (error.codigo === 'UNAUTHENTICATED') mostrarLogin();
  });
```

`consultar()` resuelve con `data`. Si la respuesta trae `errors` rechaza con un
`Error`, aunque el HTTP sea 200: `message` es el texto para mostrar (siempre con
`textContent`), `codigo` es el `extensions.code` del primer error y `errores` es
la lista completa. Si no hay conexión, `codigo` vale `SIN_CONEXION`.

`subirImagen(archivo)` sube una imagen del panel por la única ruta REST que
queda y resuelve con `{ url, bytes }`.

### Esquema final

Copia de `src/graphql/schema.graphql`, que es la fuente de verdad. Los
comentarios `# agregado` marcan lo que no está en el esquema de referencia del
enunciado.

```graphql
# Esquema de la API de Cafetería Origen: única fuente de verdad.
# Después de cambiarlo: npm run codegen.
# Lo que no está en el esquema de referencia del enunciado lleva «# agregado».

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

### Ejemplos de operaciones

**Catálogo con filtros.** El catálogo es público: no hace falta iniciar sesión.
Todos los filtros son opcionales y se combinan entre sí; `origen` es el nombre
exacto de la variedad y `texto` busca en el nombre y la descripción, sin
distinguir mayúsculas. `limit` vale 20 si no se manda y acepta de 1 a 50.

```graphql
query Menu($filtro: FiltroProductos, $limit: Int) {
  productos(filtro: $filtro, limit: $limit) {
    id
    nombre
    tipo
    tamanio
    variedad { nombre }
    precio
  }
}
```

```json
{ "filtro": { "tipo": "EXPRESO", "origen": "Colombia", "precioMax": 8000 }, "limit": 10 }
```

Respuesta:

```json
{
  "data": {
    "productos": [
      { "id": "4", "nombre": "Espresso Pocillo Colombia", "tipo": "EXPRESO", "tamanio": "Pocillo", "variedad": { "nombre": "Colombia" }, "precio": 5740 },
      { "id": "5", "nombre": "Espresso Mediano Colombia", "tipo": "EXPRESO", "tamanio": "Mediano", "variedad": { "nombre": "Colombia" }, "precio": 7360 }
    ]
  }
}
```

Con `curl`:

```bash
curl -s -X POST http://localhost:8080/graphql \
  -H 'Content-Type: application/json' \
  -d '{"query":"{ productos(filtro: { tipo: EXPRESO, origen: \"Colombia\", precioMax: 8000 }) { nombre precio } }"}'
```

Una entrada inválida (un texto vacío, un `precioMax` negativo, un `limit` fuera
de 1 a 50) responde `BAD_USER_INPUT` con un mensaje en castellano que nunca
repite el valor recibido. `producto(id)` devuelve `null` si el producto no
existe o está dado de baja.

### Decisiones que el enunciado no define

- `pedido(id)` y `producto(id)` con un id que no existe devuelven `null`.
  `NOT_FOUND` es sólo para las mutaciones sobre un id que no existe.
- Cambiarse el propio rol responde `FORBIDDEN`.
- Un pedido con `mesa: null` es para retirar en la barra.
- Límites de cada operación: profundidad de 6 niveles, hasta 5 alias, costo
  de 5000 como máximo y `limit` de 20 por defecto y 50 como máximo en las
  listas.
- Límites de cada petición a `/graphql`: una sola operación (sin batching) y
  un cuerpo de 100 KB como máximo.

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

```bash
git clone https://github.com/ulisesfossati/trabajo-final-programacion.git
cd trabajo-final-programacion
cp .env.example .env      # y completar POSTGRES_PASSWORD y DB_PASSWORD
docker compose up -d --build
```

> Si ya tenías la base creada de antes (con `trust` y la app como
> superusuario), recreala una vez para que tome las contraseñas nuevas:
> `docker compose down -v && docker compose up -d --build`.

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Panel de administración | http://localhost:8080/admin.html |
| API GraphQL | `POST` http://localhost:8080/graphql |
| Healthcheck | http://localhost:8080/api/salud |

> **Si el puerto 8080 está ocupado** (es muy común en máquinas con varios
> proyectos): `export APP_PORT=8090` (Linux/macOS) o `$env:APP_PORT=8090`
> (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

`package.json` no está montado: si cambia una dependencia o un script, hay que
reconstruir la imagen con `docker compose up -d --build`.

### Correr los tests

Los niveles y sus comandos están en la tabla de
[Trabajo final](#trabajo-final-api-graphql). Dónde vive cada uno:

| Carpeta | Qué prueba | Comando |
|---|---|---|
| `tests/unitarios/` | Funciones sueltas, sin base: Zod, permisos, errores, precio, transiciones, reglas de profundidad y costo | `npm test` |
| `tests/graphql/` | Resolvers e integración contra la base, con `executeOperation` o Supertest | `npm test` |
| `tests/seguridad-graphql/` | La batería del TP4 por `/graphql` y los tests de las fallas nuevas (25 a 32) | `npm run test:seguridad` |
| `tests/e2e/` | Tres recorridos en el navegador: un cliente arma y envía un pedido; la barista lo ve en la cola y lo pasa a LISTO; un cliente inicia sesión y publica una reseña | `npm run test:e2e` |

Los tests del TP4 que iban por las rutas REST (`tests/*.test.ts` y
`tests/seguridad/`) se pasaron a GraphQL: están en `tests/graphql/` y
`tests/seguridad-graphql/`, entre ellos los que terminan en `-del-tp4`. Los
archivos originales quedan en el repo como referencia, pero ya no corren: las
rutas que probaban no existen.

Los tests nuevos nombran el criterio de su spec (`CA-3: …`), así se puede ir
de `specs/NNN-nombre/spec.md` a su test y al revés. Las dos baterías tienen que
estar en verde en `main`: un test de seguridad en rojo es una falla abierta.

Los E2E corren en la máquina, no en el contenedor: hace falta `npm install` y, la
primera vez, `npx playwright install chromium`. Levantan su propio servidor en el
puerto 3100 con `NODE_ENV=test` y la base en memoria, y antes de cada recorrido
llaman a `resetear` y `sembrar`. La base de Docker no se toca.

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** mientras queden controles críticos sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.
El objetivo es que termine en `✔` sin que se rompan los tests.

---

## 2. Usuarios de prueba

| Usuario | Clave (en el `.env`) | Rol | Qué sirve para |
|---|---|---|---|
| `admin` | `CLAVE_ADMIN` | admin | Administración |
| `valentina` | `CLAVE_VALENTINA` | admin | La dueña del negocio |
| `barista` | `CLAVE_BARISTA` | barista | Usuario legítimo no administrador |
| `mozo` | `CLAVE_MOZO` | mozo | Personal de sala |
| `cliente` | `CLAVE_CLIENTE` | cliente | Para probar la **escalada de privilegios** |

No hay claves de fábrica: cada una se elige en el `.env`. Si queda vacía, la
app genera una al azar la primera vez y la muestra en `docker compose logs app`.
En la base se guardan hasheadas con bcrypt, nunca en texto plano.

---

## 3. Estructura

```
trabajo-final-programacion/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── Dockerfile
├── tsconfig.json               # configuración de TypeScript
├── codegen.ts                  # tipos de los resolvers a partir del esquema
├── vitest.config.ts            # qué carpetas corre npm test
├── playwright.config.ts        # E2E: levanta su propio servidor en el puerto 3100
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── specs/NNN-nombre/           # spec.md, plan.md y tasks.md de cada funcionalidad y falla
├── informe/                    # informe del TP4, una página por tema
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express: cabeceras, estáticos, /api/salud y /graphql
│   ├── config.ts               # configuración (los secretos vienen del .env)
│   ├── db.ts                   # pool de PostgreSQL
│   ├── catalogo.ts             # catálogo y cálculo de precios
│   ├── inicializar.ts          # carga inicial de datos
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── graphql/                # esquema, resolvers, contexto, loaders, permisos, errores y límites
│   ├── services/               # lógica de negocio y SQL parametrizado
│   ├── middleware/             # sesión, autorización, CSRF y errores
│   ├── routes/admin.routes.ts  # la única ruta REST: subida de imágenes
│   └── public/                 # el sitio, el panel y la barra (HTML + CSS + JS)
├── tests/
│   ├── unitarios/              # sin base de datos (npm test)
│   ├── graphql/                # resolvers e integración (npm test)
│   ├── seguridad-graphql/      # batería del TP4 y fallas 25 a 32 (npm run test:seguridad)
│   ├── e2e/                    # Playwright (npm run test:e2e)
│   └── *.test.ts, seguridad/   # tests del TP4 por REST: referencia, ya no corren
└── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
```

---

## 4. API

La API es `POST /graphql`: el esquema final y los ejemplos de las operaciones
están en [Trabajo final](#trabajo-final-api-graphql). Las rutas REST del TP4 se
borraron; quedan éstas:

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/graphql` | Toda la API: catálogo, pedidos, reseñas, sesión, panel y reportes. Las consultas también entran por `GET`; las mutaciones, sólo por `POST` |
| POST | `/api/admin/imagenes` | Subida de una imagen del panel: JSON con el archivo en base64, sólo para administradores y con token CSRF |
| GET | `/api/csrf-token` | El token CSRF que pide la subida de imágenes |
| GET | `/api/salud` | Healthcheck |

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas que hay que encontrar

Están alineadas con las planillas de seguridad del apunte y con OWASP Top 10.
La tabla es un resumen; el **inventario detallado con archivo y línea** está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md).

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `routes/admin.routes.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

La columna *Dónde* es la ubicación en la versión original del proyecto. Las 24
se corrigieron en el TP4 (el informe está en [`informe/`](informe/)). En el
trabajo final las rutas REST se borraron, salvo la subida de imágenes: lo que
hacían lo hacen ahora los resolvers de `src/graphql/resolvers/`, con las mismas
correcciones y la batería de tests pasada a GraphQL.

El detalle de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las 28 fallas, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.


Cada falla de la tabla tiene además **un test que la detecta** en
`npm run test:seguridad`. El mapeo falla → test está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*).

---

## 6. Reglas de la práctica

El apunte es explícito: **se observa y se defiende, no se automatiza**.

- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?

---

## 7. Entregables del alumno

Copiar el link del repositorio en [`Documento de Google Sheet`](https://docs.google.com/spreadsheets/d/1pDqMmQXn5BgECrv8xF_jXD2uE_Iyz9xq38HmnOxnvBU/edit?gid=0#gid=0)
