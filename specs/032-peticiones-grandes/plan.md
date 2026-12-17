# Plan de implementación: Tamaño de petición sin límite

**Carpeta**: `specs/032-peticiones-grandes/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

`/graphql` pasa a tener su propio parser de JSON, con tope de 100 KB, montado
antes que el parser general de 1 MB. Un middleware de errores, sólo para esa
ruta, convierte el «cuerpo demasiado grande» y el «JSON inválido» en errores con
formato GraphQL.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Express 4 (`express.json`)

**Datos**: no usa la base

**Tests**: Vitest y Supertest contra `POST /graphql`, en `tests/seguridad-graphql/`

**Límites que aplican**: 100 KB por petición a `/graphql`

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/` (no agrega resolvers).
- [ ] Toda consulta SQL es parametrizada (no agrega consultas).
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Middleware

En `src/graphql/peticion.ts` (el mismo archivo de `specs/029`):

```ts
export const TAMANO_MAXIMO = '100kb';
export const cuerpoJson = express.json({ limit: TAMANO_MAXIMO });
export function erroresDelCuerpo(err: unknown, req: Request, res: Response, next: NextFunction): void
```

`erroresDelCuerpo` mira el `type` del error que deja `express.json`:

- `entity.too.large`: responde 413 con el error de CA-1.
- `entity.parse.failed`: responde 400 con el error de CA-5.
- cualquier otro: `next(err)`, para que lo tome el manejador general.

### Orden en `src/app.ts`

```ts
app.use('/graphql', cuerpoJson, erroresDelCuerpo);   // antes del parser general
app.use(express.json({ limit: '1mb' }));             // el del TP4, sin cambios
```

El orden importa: si el parser general corriera primero, leería hasta 1 MB y
el de 100 KB encontraría el cuerpo ya leído. `express.json` no vuelve a leer un
cuerpo que ya fue procesado, así que el parser general no pisa al de `/graphql`.

### Resolvers, servicios y loaders

No cambian.

### Validaciones con Zod

No aplica: el control es anterior al esquema.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Un documento de varios MB ocupa memoria y procesador | `express.json` corta la lectura al pasar los 100 KB | `tests/seguridad-graphql/032-tamano.test.ts` › `CA-1`, `CA-2` |
| El tamaño se esconde en las variables | El límite es del cuerpo entero | `tests/seguridad-graphql/032-tamano.test.ts` › `CA-4` |
| Un cuerpo comprimido chico que se expande a varios MB | `express.json` cuenta los bytes ya descomprimidos | sin test propio: es el comportamiento documentado de `express.json` |
| El mensaje de «JSON inválido» repite el cuerpo (fallas 5 a 7 del TP4) | El mensaje es fijo | `tests/seguridad-graphql/032-tamano.test.ts` › `CA-5` |
| El límite rompe la subida de imágenes | Se monta sólo en `/graphql` | `tests/seguridad-graphql/032-tamano.test.ts` › `CA-6` |

## Archivos

```text
src/graphql/peticion.ts                       cuerpoJson y erroresDelCuerpo
src/app.ts                                    monta el parser de /graphql antes del general
tests/seguridad-graphql/032-tamano.test.ts    un test por criterio
SEGURIDAD-GRAPHQL.md                          reflexión de la falla 32
```
