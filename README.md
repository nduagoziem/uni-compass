# uni-compass

Free, no-login, offline-first 3D campus map + walking compass PWA.
Monochrome (black & white), light/dark/system themes, Richard Mille inspired instrument aesthetic.

- Vue 3 + Vite + TypeScript (strict), Pinia, Leaflet (npm-bundled), `idb`
- Hand-written search index and A* router. No external tiles. No CDN. No Google.
- The app makes **zero network requests to other origins** — enforced by a dev proxy guard and unit tests.

## Dev

```
npm install
npm run dev      # guarded dev server (cross-origin requests refused, see proxy-allowlist.yml)
npm test         # Vitest
npm run build    # typecheck + production PWA build
```

## Importing your own campus

Drop your Geofabrik-extracted GeoJSON into `src/data/` and replace `campus.ts` exports.
Expected feature properties are documented in `src/types.ts`.

## Conventional commits

Standard commit format: `feat: ...`, `fix: ...`, `chore: ...`, `docs: ...`, `refactor: ...`, `test: ...`.
