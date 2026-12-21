# Especificación: Sesión por GraphQL

**Carpeta**: `specs/008-sesion/`

**Origen**: funcionalidad 8 del enunciado

**Responsable**: Fede

**Creada**: 2026-12-20

**Estado**: En revisión

**Pedido**: "`login(usuario, contrasena)`, `logout` y `yo`. La sesión es la misma del TP4: la cookie `sid`, `HttpOnly` y `SameSite`. Un usuario inexistente y una contraseña mala responden lo mismo, con `UNAUTHENTICATED`. `yo` devuelve el usuario de la sesión o `null`."

## Qué resuelve

Hoy la sesión vive en tres rutas REST (`POST /api/auth/login`, `POST /api/auth/logout` y `GET /api/auth/yo`). Con GraphQL pasan a ser dos mutaciones y una query de `POST /graphql`, y el sitio y el panel dejan de hablar con `/api/auth`. La sesión no se reescribe: los resolvers llaman a lo que ya existe (`usuarios.autenticar`, `crearSesion`, `destruirSesion` de `middleware/sesion.ts`), así que se conservan las correcciones del TP4 (fallas 1, 13 a 17).

El límite de intentos del login (falla 12) hoy vive en la ruta y se cuenta por petición HTTP. Esta especificación no lo migra: es la falla 26 (`specs/026`), que se hace enseguida después.

## Historias de usuario

### HU-1: Entrar y salir (P1)

Como persona del personal o clienta con cuenta, quiero iniciar y cerrar sesión desde el sitio y el panel, para usar lo que mi rol permite.

### HU-2: Saber quién soy (P1)

Como front, quiero preguntar quién está logueado con una sola operación que no falle si nadie lo está, para decidir qué pantalla mostrar.

### HU-3: Un login que no filtra nada (P1)

Como dueño de la cafetería, quiero que el login no diga qué cuentas existen, no se deje engañar con SQL y no repita lo que escribió quien lo usa, para que no sirva para espiar cuentas ni para inyectar scripts.

## Criterios de aceptación

Los usuarios son los iniciales (`admin`, `barista`, `mozo`, `cliente`, `valentina`). Los tests toman las claves de `CLAVE_*` o las fijan al crear el usuario de prueba.

- **CA-1**: **Dado** un usuario y su contraseña correctos, **cuando** se ejecuta `login`, **entonces** devuelve el usuario (`id`, `usuario`, `nombre` y `rol`) y deja la cookie de sesión `sid`.
- **CA-2**: **Dado** un usuario que no existe, **cuando** se ejecuta `login`, **entonces** responde `UNAUTHENTICATED` con el mensaje «Usuario o contraseña incorrectos.» y no deja cookie.
- **CA-3**: **Dado** un usuario que existe con una contraseña equivocada, **cuando** se ejecuta `login`, **entonces** responde exactamente lo mismo que en CA-2: mismo código, mismo mensaje, sin cookie (falla 17 del TP4).
- **CA-4**: **Dado** un `usuario` o una `contrasena` con HTML (`<img src=x onerror=alert(1)>`), **cuando** se ejecuta `login`, **entonces** el mensaje del error no repite lo que se mandó (fallas 5 y 7 del TP4).
- **CA-5**: **Dado** un `usuario` o una `contrasena` vacíos, **cuando** se ejecuta `login`, **entonces** responde `BAD_USER_INPUT` con el mensaje «Falta usuario o contraseña.», no consulta la base y no deja cookie.
- **CA-6**: **Dado** un `usuario` de más de 50 caracteres o una `contrasena` de más de 128, **cuando** se ejecuta `login`, **entonces** responde `BAD_USER_INPUT` con el mensaje «El usuario o la contraseña son demasiado largos.» y no consulta la base.
- **CA-7**: **Dado** un texto de inyección SQL (`' OR '1'='1' --`) como `usuario` y como `contrasena`, mandado en variables, **cuando** se ejecuta `login`, **entonces** responde lo mismo que en CA-2 y no se crea ninguna sesión (falla 1 del TP4).
- **CA-8**: **Dada** una sesión iniciada, **cuando** se ejecuta `yo`, **entonces** devuelve el usuario de la sesión.
- **CA-9**: **Dada** una petición sin sesión, **cuando** se ejecuta `yo`, **entonces** devuelve `null` y no un error.
- **CA-10**: **Dada** una sesión iniciada, **cuando** se ejecuta `logout`, **entonces** devuelve `true`, borra la sesión del servidor y le pide al navegador que borre la cookie `sid`.
- **CA-11**: **Dada** una petición sin sesión, **cuando** se ejecuta `logout`, **entonces** también devuelve `true`: cerrar una sesión que no existe no es un error.
- **CA-12**: **Dado** el recorrido completo por HTTP, **cuando** se hace `login`, `yo` con la cookie, `logout` y `yo` con la cookie vieja, **entonces** el primer `yo` devuelve el usuario y el último devuelve `null`: la sesión se borró del servidor, no sólo del navegador (falla 16 del TP4).
- **CA-13**: **Dado** un `login` correcto por HTTP, **cuando** se lee la cabecera `Set-Cookie`, **entonces** la cookie `sid` lleva `HttpOnly`, `SameSite=Lax`, `Path=/` y `Max-Age`, y lleva `Secure` si y sólo si `NODE_ENV` es `production` (falla 13 del TP4).
- **CA-14**: **Dados** varios `login` correctos seguidos, **cuando** se comparan las cookies, **entonces** cada una tiene un identificador distinto de 64 caracteres hexadecimales, y al iniciar sesión con una cookie vieja esa cookie deja de valer (fallas 14 y fijación de sesión).
- **CA-15**: **Dada** una sesión cuyo vencimiento ya pasó, **cuando** se ejecuta `yo` con su cookie, **entonces** devuelve `null` y la sesión se borra del servidor (falla 15 del TP4).
- **CA-16**: **Dado** un `login` correcto, **cuando** se mira todo lo que devuelve la respuesta HTTP, **entonces** no aparece la contraseña ni su hash (empieza con `$2`).

## Fragmento de SDL

Sin cambios: `login`, `logout` y `yo` ya están en `schema.graphql`.

```graphql
type Query    { yo: Usuario }
type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Usuario inexistente o contraseña mala | `UNAUTHENTICATED` | Usuario o contraseña incorrectos. | CA-2, CA-3, CA-7 |
| Usuario o contraseña vacíos | `BAD_USER_INPUT` | Falta usuario o contraseña. | CA-5 |
| Usuario o contraseña demasiado largos | `BAD_USER_INPUT` | El usuario o la contraseña son demasiado largos. | CA-6 |

Ningún mensaje repite lo que escribió el usuario.

## Fuera de alcance

- El límite de intentos fallidos por IP y por cuenta (falla 12) y el abuso de alias: `specs/026`. Hasta que se haga, `login` por GraphQL no tiene tope de intentos; la 026 se hace a continuación, el mismo día.
- Los mensajes de error inesperados y las sugerencias «Did you mean…»: `specs/031`.
- El control de rol de las demás operaciones: cada funcionalidad lo hace en la suya.
- Cambiar la contraseña: `specs/009` (`cambiarContrasena`).

## Supuestos y decisiones

- **La sesión es la misma del TP4.** `crearSesion` y `destruirSesion` no se tocan: tienen el identificador aleatorio de 256 bits, el vencimiento por inactividad (30 min) y absoluto (8 h), la cookie con sus banderas y el descarte de la sesión anterior al iniciar una nueva.
- **Un solo mensaje para las credenciales malas.** Se agrega un parámetro opcional a `noAutenticado()` en `errores.ts` para poder dar «Usuario o contraseña incorrectos.» con el mismo código que usa `requiereSesion`.
- **`yo` no falla sin sesión.** El front lo usa para decidir qué mostrar; que devuelva `null` evita tratar «no hay sesión» como un error.
- **`logout` es idempotente.** Responde `true` aunque no haya sesión.
- **Topes de 50 y 128 caracteres.** Con `usuario` de hasta 50 y `contrasena` de hasta 128, ninguna cuenta ni contraseña real queda afuera y una cadena enorme no llega a bcrypt ni a la base.
- **No se corrige la diferencia de tiempo entre un usuario inexistente y una contraseña mala.** `usuarios.autenticar` sólo corre bcrypt si el usuario existe, así que un atacante con cronómetro podría distinguirlos. Es el comportamiento del TP4 (que el enunciado pide conservar) y queda anotado en `SEGURIDAD-GRAPHQL.md` como límite conocido.
- **CSRF.** `/graphql` exige `Content-Type: application/json` (`csrfPrevention`) y la cookie es `SameSite=Lax`: un formulario de otro sitio no puede hacer un login ni un logout.
