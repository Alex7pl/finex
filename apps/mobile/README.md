# FineX para iPhone y Android

App nativa con Expo SDK 58. Habla directamente con `apps/api` usando las
[rutas móviles](../../docs/auth-api.md) y comparte contratos con `packages/shared`.

## Cómo está hecha

- `src/app`: las rutas (Expo Router). Solo eligen qué pantalla se ve.
- `src/features`: las pantallas y hojas de cada parte de la app.
- `src/ui`: las piezas comunes. Las ventanas de la web son aquí hojas: `openSheet(<ProfileSheet />)`.
- `src/data`: la API, la sesión y las consultas. `useApi` lee y `useCommand` guarda con los mismos
  comandos que las acciones de la web.

Los cálculos, textos y validaciones no van aquí: están en `packages/shared` y los usan la web y la app.

## Desarrollo en tu móvil

El móvil y el Mac tienen que estar en la misma wifi.

1. Instala **Expo Go** desde la App Store.
2. Levanta la base de datos y la API:
   ```bash
   docker compose up -d postgres
   pnpm dev:api
   ```
   La API del `docker compose` no sirve: solo escucha en `127.0.0.1`.
3. Arranca la app y escanea el QR con la cámara:
   ```bash
   pnpm --filter @finex/mobile start
   ```

En desarrollo la app busca la API en la IP del Mac, puerto 3000. Para usar otra,
define `EXPO_PUBLIC_API_URL`.

## Instalarla en el iPhone

1. Copia `.env.example` como `.env.production.local` y pon la URL de la API.
2. En Xcode, *Settings > Accounts*, añade tu Apple ID.
3. Conecta el iPhone por cable, con el modo desarrollador activado, y ejecuta:
   ```bash
   pnpm --filter @finex/shared build
   cd apps/mobile
   pnpm expo run:ios --configuration Release --device
   ```

Con una cuenta gratuita la firma caduca a los 7 días y hay que repetir el paso 3.
La carpeta `ios/` se genera sola: los cambios nativos van en `app.json`.

## Comprobaciones

```bash
pnpm --filter @finex/mobile typecheck
pnpm --filter @finex/mobile test
```

## Diferencias con la web

La disposición del resumen se guarda en el móvil, igual que la web la guarda en el navegador: no se
sincronizan.

El motor de React Native no trae todo `Intl`. Comprobado en iOS 26.5:

- `bigint.toLocaleString("es-ES")` no separa los miles; usa `formatMoney`.
- `timeZoneName: "longOffset"` devuelve `GMT` sin el desfase.
