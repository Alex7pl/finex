# Autenticación

Hay dos formas de llevar la misma sesión. Los tokens, su rotación y la tabla
`user_tokens` son comunes.

| Cliente | Rutas | Dónde van los tokens | Protección frente a otras webs |
| --- | --- | --- | --- |
| Web | `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/verifyLogin` | Cookies `httpOnly` | `requireAllowedOrigin` |
| App móvil | `/auth/mobile/login`, `/auth/mobile/register`, `/auth/mobile/refresh`, `/auth/mobile/logout` | Cuerpo de la respuesta y `Authorization: Bearer` | No hace falta: el navegador nunca envía un `Bearer` por su cuenta |

La web no debe usar las rutas móviles: los tokens quedarían al alcance de los
scripts de la página.

## Rutas móviles

`POST /auth/mobile/login` con `{ "email", "password" }`,
`POST /auth/mobile/register` con `{ "username", "email", "password" }` y
`POST /auth/mobile/refresh` con `{ "refreshToken" }` devuelven `MobileSession`:

```json
{ "accessToken": "…", "refreshToken": "…" }
```

`POST /auth/mobile/logout` con `{ "refreshToken" }` cierra la sesión y devuelve
`{ "success": true }`, también si el token ya no existe. El token de acceso sigue
siendo válido hasta que caduca.

Los contratos están en `@finex/shared/auth/auth.schema.js`.

| Estado | Código | Cuándo |
| --- | --- | --- |
| 400 | `ValidationError` | Cuerpo mal formado o datos de registro no válidos. |
| 401 | `UnauthorizedError` | Token de renovación inválido, caducado o ya usado: hay que volver a entrar. |
| 404 | `UserNotFound` | Correo o contraseña incorrectos. |
| 409 | `UserAlreadyExists` | Ya hay una cuenta con ese correo o nombre de usuario. |
| 429 | `TooManyAttempts` | Más de 10 intentos de entrar en una cuenta en 15 minutos, o más de 20 altas en una hora entre todos. |

## Reglas para el cliente

- El resto de la API se usa igual, con `Authorization: Bearer <accessToken>`. Si
  llega esa cabecera, las cookies se ignoran.
- Ante un 401, renovar una vez y repetir la petición.
- Cada token de renovación sirve una sola vez. Reutilizarlo cierra la sesión
  entera, así que las peticiones simultáneas deben compartir una única renovación.
