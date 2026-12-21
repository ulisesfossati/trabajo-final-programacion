# Plan: 026

- `graphql/seguridad.ts` (bloque 26): regla de validación `limitarAlias`. Cuenta alias por operación, expandiendo fragmentos, con cada fragmento calculado una vez.
- `services/intentos-login.service.ts`: contador en memoria por IP (20) y por cuenta en minúsculas (5), ventana de 15 minutos. El intento se anota **antes** de comprobar la contraseña y se devuelve si era correcta: así las peticiones simultáneas no se cuelan.
- `resolvers/sesion.ts`: llama al servicio después de validar.
- `entorno-test.service.ts`: `resetear` también limpia los contadores.
- Riesgos: bloquear una cuenta ajena a propósito (igual que en el TP4); el contador se pierde al reiniciar.
