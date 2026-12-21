# Especificación: Administración por GraphQL

**Carpeta**: `specs/009-administracion/`

**Origen**: Funcionalidad F9 del enunciado

**Responsable**: Ramiro

**Creada**: 2026-12-20

**Estado**: Borrador

**Pedido**: "Migrar las operaciones de administración (`usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion`) a GraphQL, restringidas exclusivamente a usuarios con rol `ADMIN`, manteniendo las validaciones de seguridad del TP4."

## Qué resuelve

Actualmente la gestión de usuarios, el reporte de ventas por origen y la prueba de conexión del panel viven en rutas REST (`src/routes/`). Esta funcionalidad expone esas cuatro operaciones a través de `POST /graphql` con control de rol `ADMIN`, validación de entradas con Zod y sin regresiones de seguridad.

## Historias de usuario

### HU-1: Gestionar usuarios y roles (P1)

Como `ADMIN`, quiero listar los usuarios registrados y cambiarles el rol (sin poder cambiarme el mío propio) para administrar el acceso al sistema.

### HU-2: Consultar reporte por origen (P2)

Como `ADMIN`, quiero obtener las unidades vendidas y el monto facturado agrupados por origen en un rango de fechas para analizar las ventas.

### HU-3: Probar conexión a hosts permitidos (P2)

Como `ADMIN`, quiero verificar la conectividad contra una lista blanca de hosts permitidos para diagnosticar la red sin abrir un vector de inyección de comandos.

## Criterios de aceptación

- **CA-1**: **Dado** un usuario autenticado con rol `ADMIN`, **cuando** ejecuta `usuarios`, `cambiarRol`, `reportePorOrigen` o `probarConexion`, **entonces** las operaciones se ejecutan y devuelven los datos esperados.
- **CA-2**: **Dado** un cliente sin sesión (anónimo), **cuando** ejecuta `usuarios`, `cambiarRol`, `reportePorOrigen` o `probarConexion`, **entonces** recibe `UNAUTHENTICATED`.
- **CA-3**: **Dado** un usuario autenticado con rol `CLIENTE` o `BARISTA`, **cuando** ejecuta cualquiera de las cuatro operaciones de administración, **entonces** recibe `FORBIDDEN`.
- **CA-4**: **Dado** un `ADMIN` autenticado, **cuando** intenta ejecutar `cambiarRol` sobre su propio `usuarioId`, **entonces** recibe `FORBIDDEN` y su rol no cambia.
- **CA-5**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `cambiarRol` con un `usuarioId` que no existe, **entonces** recibe `NOT_FOUND`.
- **CA-6**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `probarConexion` con un host fuera de la lista blanca, **entonces** recibe `BAD_USER_INPUT` y no se ejecuta ningún proceso.
- **CA-7**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `reportePorOrigen(desde, hasta)` con fechas mal escritas, **entonces** recibe `BAD_USER_INPUT`.

## Fragmento de SDL

```graphql
# F9 usa las definiciones ya existentes en src/graphql/schema.graphql:
# - Query.usuarios
# - Query.reportePorOrigen(desde: String!, hasta: String!)
# - Query.probarConexion(host: String!) (o Mutation según schema.graphql)
# - Mutation.cambiarRol(usuarioId: ID!, rol: Rol!)
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Usuario sin sesión | `UNAUTHENTICATED` | `Tenés que iniciar sesión para realizar esta operación.` | CA-2 |
| Rol distinto de `ADMIN` | `FORBIDDEN` | `No tenés permisos para realizar esta operación.` | CA-3 |
| Un `ADMIN` intenta cambiar su propio rol | `FORBIDDEN` | `No podés cambiar tu propio rol.` | CA-4 |
| `usuarioId` inexistente en `cambiarRol` | `NOT_FOUND` | `El usuario indicado no existe.` | CA-5 |
| Host fuera de la lista blanca en `probarConexion` | `BAD_USER_INPUT` | `El host indicado no está permitido.` | CA-6 |
| Fechas inválidas en `reportePorOrigen` | `BAD_USER_INPUT` | `Las fechas deben tener un formato válido (YYYY-MM-DD).` | CA-7 |

## Fuera de alcance

- Alta, edición y baja de productos, cambiar contraseña, borrar reseña y resumen de ventas: se migran en `feature/panel-graphql` junto con `admin.js`.
- Pantalla de diagnóstico (`debug.routes.ts`): se elimina según lo acordado en el reparto.

## Supuestos y decisiones

- La lógica de `probarConexion` se mueve desde `src/routes/admin.routes.ts` a un service, conservando la lista blanca de hosts y el uso de `spawn` sin shell.
- `reportePorOrigen(desde, hasta)` se apoya en una función en `src/services/reportes.service.ts` con consultas parametrizadas.
- Los resolvers son delgados: validan con Zod, llaman a `requiereRol(ctx, 'admin')` y delegan en `src/services/`.