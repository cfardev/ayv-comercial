---
id: T-024
title: Pulido del cliente (bundle, build local y 401 de UploadThing en consola)
status: done
phase: 4
depends_on: [T-021]
parallel_safe: true
touches:
  - apps/client/src/App.tsx (rutas con React.lazy)
  - apps/client/package.json (script build)
  - apps/client/src/lib/uploadthing.ts
  - apps/client/src/modules/products/components/product-image-dropzone.tsx
  - apps/client/src/modules/brands/components/brand-logo-dropzone.tsx
  - specs/qa/scripts/tour.mjs (quitar el filtro del 401)
requirements: [RNF-3, RNF-9]
---

## Objetivo

Tres detalles que el QA final (T-021) encontró y que no rompen ninguna función, pero que conviene corregir.

## Contexto (leer antes)

- `specs/qa-report.md`, sección «Pendientes convertidos en ticket».

## Alcance

**Incluye**
1. **Bundle único de 1,67 MB (513 kB gzip)**, el mismo que sirve producción. Cargar las páginas con `React.lazy` + `Suspense` por ruta para que la primera carga en móvil (RNF-2, RNF-3) baje. Las páginas de reportes (jsPDF, xlsx) son las más pesadas.
2. **`vite build` en local genera un bundle de desarrollo**: el `.env` de la raíz trae `NODE_ENV=development` y Vite lo aplica al build (2,26 MB, React en modo desarrollo y el botón de React Query Devtools visible). Railway no se ve afectado porque no tiene `.env` y define `NODE_ENV` en sus variables. Forzar `--mode production`/`NODE_ENV=production` en el script `build` del cliente, o documentarlo en el `README.md`.
3. **401 en consola en Productos y Marcas**: el `GET /api/uploadthing` que hace `useUploadThing` para leer la configuración de rutas no lleva `Authorization`. Pasar un `fetch` propio a `generateReactHelpers` que agregue el token **solo** a las peticiones de `/api/uploadthing` (nunca a los servidores de UploadThing) y quitar entonces el `headers` duplicado de los dos dropzones. Probar una subida real con el token de UploadThing. Quitar después el filtro de ese 401 en `specs/qa/scripts/tour.mjs`.

## Criterios de aceptación

- [ ] El chunk inicial queda por debajo de ~600 kB sin comprimir y cada pantalla carga su parte al navegar.
- [ ] `pnpm --filter @ayv-comercial/client build` con el `.env` de desarrollo no incluye Devtools (`grep -c "tsqd-" dist/assets/*.js` = 0).
- [ ] `/productos/nuevo` y `/marcas` sin errores en consola, y una subida de imagen funciona.
- [ ] `pnpm run verify` en verde.

## Verificación

- `pnpm run verify`.
- `QA_BROWSERS=chromium bash specs/qa/scripts/run-all.sh` (el recorrido marca los errores de consola de cada pantalla).

## Notas de cierre

- **Bundle** (`vite build`, sin comprimir / gzip, chunk que carga `index.html`):
  - Antes, producción (`NODE_ENV=production`): 1.672,24 kB / 513,46 kB. Antes, con el `.env` de desarrollo: 2.352,21 kB / 620,13 kB, con Devtools.
  - Después (con el `.env` de desarrollo): 494,53 kB / 152,70 kB. Ningún chunk pasa de 500 kB, así que Vite ya no avisa. Los más pesados se cargan solo al navegar: `jspdf.plugin.autotable` 421 kB, `export-table` (xlsx) 285 kB, `html2canvas` 201 kB y `uploadthing` 96 kB.
- **Rutas perezosas** (`App.tsx`): todas las pantallas usan `React.lazy` con `Suspense fallback={null}` dentro del layout, así que el menú se queda mientras carga la pantalla. `DashboardHomePage` se carga de entrada porque es la pantalla de llegada y solo suma ~10 kB. `LoginPage` también es perezosa: arrastra react-hook-form y zod, y cargarla de entrada subía el chunk a 591 kB. Fuera de "touches": una línea en `modules/auth/auth-flow.test.tsx` (`vi.dynamicImportSettled()`) para que el test espere el chunk del login.
- **Build local**: el script `build` del cliente ahora es `tsc -b && NODE_ENV=production vite build`. Con `NODE_ENV` ya definido en el proceso, Vite ignora el `NODE_ENV=development` del `.env`. Railway no cambia: ya construía con `NODE_ENV=production`, y su comando de build y de arranque siguen igual. Con el `.env` de desarrollo: `grep -c "tsqd-"` = 0 en todos los `.js` y no aparece `jsxDEV`.
- **401 de UploadThing**: `lib/uploadthing.ts` le pasa a `generateReactHelpers` un `fetch` (`uploadThingFetch`) que agrega `Authorization` solo cuando la URL es del mismo origen y su ruta es exactamente `/api/uploadthing`. UploadThing usa ese mismo `fetch` para el HEAD a sus servidores (`fetchEff(presigned.url)`), así que el filtro hace falta. Se quitó el `headers` de los dos dropzones. Test: `lib/uploadthing.test.ts`, 4 casos (agrega el token, conserva los headers, no lo manda a UploadThing ni a otro origen, no toca otras rutas).
- **Verificación**:
  - `pnpm run verify` en verde: API 344 tests, cliente 149.
  - Base PostgreSQL local desechable (puerto 54375), migrada y sembrada: `e2e.mjs` 44/44 y `tour.mjs chromium full` 38/38, ya sin el filtro del 401. `productos`, `producto-nuevo`, `producto-editar` y `marcas` salen sin errores de consola.
  - Subida real con el `UPLOADTHING_TOKEN` del `.env`, pasado solo por variable de entorno y con la API en modo dev de UploadThing. `/productos/nuevo` y `/marcas` suben la imagen y la muestran, sin errores de consola. `GET` y `POST /api/uploadthing` → 200 con token. `HEAD`/`PUT` a `sea1.ingest.uploadthing.com` sin token.
  - Quedaron 2 imágenes de prueba de 1×1 px en la app de UploadThing; se pueden borrar desde su panel: `fZDSYWEztpNMHaAzHhBg5ueMrPEkOzYZh1wX2G6DovqAgsdm` y `fZDSYWEztpNMRNNeHDR0pwGbmNtWLoKhCueTP43lzJvy8gXF`.
- **Problema ajeno al ticket**: `run-all.sh` no puede hacer el recorrido si el repo está bajo `.claude/worktrees/`. El `sendFile` de Express rechaza rutas con un segmento que empieza con punto, así que la API devuelve 404 en todas las rutas de la SPA menos `/`. Por eso el recorrido corrió con `vite preview` (que hace de proxy de `/api` a la API compilada) en lugar de la API sirviendo el build. En el checkout principal no pasa. No se tocó nada en producción.
