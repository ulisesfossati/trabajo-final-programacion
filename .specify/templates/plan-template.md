# Plan de implementación: [FUNCIONALIDAD]

**Carpeta**: `specs/[NNN-nombre]/` | **Fecha**: [DATE] | **Spec**: [spec.md](./spec.md)

## Resumen

[Qué se construye y con qué enfoque, en tres líneas.]

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Express 4, Apollo Server 4, graphql 16, DataLoader, Zod

**Datos**: PostgreSQL 16 con `pg`, consultas parametrizadas

**Tests**: Vitest, `server.executeOperation` y Supertest; Playwright para los E2E

**Límites que aplican**: [profundidad, costo, alias, `limit`, tamaño de la petición: ver AGENTS.md]

## Chequeo de la constitución

*Se revisa antes de escribir código y otra vez antes de abrir el PR. Ver `.specify/memory/constitution.md`.*

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/`.
- [ ] Toda consulta SQL es parametrizada.
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Resolvers

[Qué campos resuelve, en qué archivo de `src/graphql/resolvers/` y qué servicio llama cada uno.]

### Servicios

[Qué funciones de `src/services/` se usan tal cual, cuáles cambian y cuáles se agregan.]

### Loaders

[Qué loader de `src/graphql/loaders.ts` hace falta y con qué clave agrupa. Si no hace falta, decir por qué.]

### Validaciones con Zod

[Esquema de cada entrada: campos, rangos y mensaje de cada error.]

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| [riesgo] | [medida] | [archivo › nombre del test] |

## Archivos

```text
[archivos que se crean o cambian, con una línea de para qué]
```

## Dudas abiertas

- [Lo que falta decidir antes de implementar. Si no hay, borrar la sección.]
