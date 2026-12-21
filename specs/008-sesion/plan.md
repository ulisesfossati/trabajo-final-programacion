# Plan de implementación: Sesión por GraphQL

**Carpeta**: `specs/008-sesion/` | **Fecha**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

## Resumen

`resolvers/sesion.ts` implementa `login`, `logout` y `yo` como resolvers delgados: validan la entrada con Zod y llaman a `usuarios.autenticar`, `crearSesion` y `destruirSesion`, que son los del TP4. `noAutenticado()` de `errores.ts` pasa a aceptar un mensaje opcional.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, Zod, bcryptjs (ya instaladas)

**Datos**: tabla `usuarios`, consulta parametrizada que ya existe en `usuarios.service.ts`

**Tests**: Vitest. Resolvers con `executeOperation` y una `res` simulada que registra `cookie` y `clearCookie`; la cookie de punta a punta con Supertest. En `tests/graphql/` y `tests/seguridad-graphql/`

**Límites que aplican**: `usuario` hasta 50 caracteres, `contrasena` hasta 128; el tope de intentos se hace en `specs/026`

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/`.
- [ ] Toda consulta SQL es parametrizada (la de `buscarPorUsername` ya lo es).
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Resolvers (`src/graphql/resolvers/sesion.ts`)

```ts
Query.yo:        (_padre, _args, ctx) => ctx.usuario ? aUsuario(ctx.usuario) : null
Mutation.login:  valida usuario y contrasena -> usuarios.autenticar -> crearSesion(ctx.req, ctx.res, sesion)
Mutation.logout: destruirSesion(ctx.req); ctx.res.clearCookie('sid', { path: '/' }); true
```

`aUsuario` arma el objeto que devuelve el esquema (`usuario` en lugar de `username`) sin tocar `resolvers/usuario.ts`, que es de otro integrante.

### Servicios y loaders

No cambian. `usuarios.autenticar` ya compara con `bcrypt.compare` y devuelve `null` si el usuario no existe o la contraseña no coincide.

### Errores (`src/graphql/errores.ts`)

`noAutenticado(mensaje = 'Necesitás iniciar sesión.')`: el parámetro es opcional, así que `requiereSesion` sigue igual.

### Validaciones con Zod

Dos esquemas, uno por argumento, para que el mensaje no lleve el nombre del campo:

- `usuario`: texto de 1 a 50 caracteres. Vacío: «Falta usuario o contraseña.». Largo: «El usuario o la contraseña son demasiado largos.».
- `contrasena`: texto de 1 a 128 caracteres, con los mismos mensajes.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Inyección SQL en el login (falla 1) | Variables de GraphQL y consulta parametrizada de `buscarPorUsername` | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-7` |
| Enumeración de usuarios (falla 17) | Un mismo código y un mismo mensaje para usuario inexistente y contraseña mala | `tests/graphql/sesion.test.ts` › `CA-2`, `CA-3` |
| XSS reflejado en el mensaje de error (fallas 5 y 7) | Mensajes fijos de Zod, nunca con el valor recibido | `tests/graphql/sesion.test.ts` › `CA-4` |
| Cookie robable o sin banderas (falla 13) | `crearSesion` del TP4: `HttpOnly`, `SameSite=Lax`, `Secure` en producción | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-13` |
| Identificador predecible o fijación de sesión (falla 14) | 32 bytes aleatorios; al iniciar sesión se descarta la anterior | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-14` |
| Sesiones que no vencen (falla 15) | Vencimiento por inactividad y absoluto del TP4 | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-15` |
| Logout que sólo borra la cookie (falla 16) | `destruirSesion` borra la sesión del servidor | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-12`; `tests/graphql/sesion.test.ts` › `CA-10` |
| Contraseña o hash en la respuesta | `Usuario` no tiene ese campo; `aUsuario` arma el objeto a mano | `tests/seguridad-graphql/sesion-del-tp4.test.ts` › `CA-16` |
| Login sin tope de intentos hasta la 026 | Queda anotado como fuera de alcance; la 026 se hace enseguida | `specs/026` |

## Archivos

```text
src/graphql/resolvers/sesion.ts                       login, logout y yo
src/graphql/errores.ts                                noAutenticado(mensaje?)
tests/graphql/sesion.test.ts                          CA-1 a CA-11
tests/seguridad-graphql/sesion-del-tp4.test.ts        CA-7, CA-12 a CA-16
SEGURIDAD-GRAPHQL.md                                  (la 26 y la 31 las escribe Fede en sus ramas)
```
