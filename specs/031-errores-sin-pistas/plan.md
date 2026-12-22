# Plan: 031

- `graphql/seguridad.ts` (bloque 31): `formatearError(formateado, entorno, original?)`. Quita `stacktrace`, reemplaza los errores sin código conocido y, en producción, saca la sugerencia «Did you mean».
- `graphql/servidor.ts`: pasa el entorno a `formatError` y apaga `includeStacktraceInErrorResponses`.
