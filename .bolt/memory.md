# Project memory

## Product intent & audience

- Offline-first campus navigation PWA: 3D monochrome map, place search, walking routes, compass.
- Target users: campus visitors/students needing wayfinding without network or login; fully anonymous, local-only usage.
- Fully offline: no tiles, no CDN, no login; installs as PWA; data persists in browser (localStorage) with file export/import of user-added places.

## Brand personality & voice

- Utilitarian, precise, dependable; strict monochrome (pure black/white) aesthetic reinforces a stark, functional identity.
- Nickname-aware search hints at community familiarity (e.g. "TLT", "LT1").

## Visual design & UX direction

- 3D map: buildings as extruded black-and-white blocks with light-direction shading; plain background; rendered from local GeoJSON.
- Themes: light / dark / system, all pure monochrome.
- Walking compass: live heading dial + locate-me; device sensors with graceful fallback.
- Add-place flow: long-press (or right-click) on map opens "Add a place" form with the picked location pre-captured.
- Routes show distance, time, bearing.

## Decisions, constraints & rationale

- Hard zero-network guarantee, enforced three ways: dev server refuses external proxies; app throws on cross-origin requests in dev; tests scan source for external references.
- Routing: hand-written A* over campus walkways.
- No git repo in workspace; conventional commit convention documented in README for future push to GitHub.
- Build verified: 30 tests passing; dev-server guard script kept as plain `.mjs` JS (no TS syntax — earlier bug source).
- No authentication anywhere; all storage is local device storage.

## Open questions & assumptions

- No `.bolt/prompt` exists yet; no explicit user instructions recorded.
- Assumed single-campus scope and walking-only routing (no transit/driving).
- User-added places are per-browser only until export/import is used; sync across devices unaddressed.
- Accessibility beyond theming (screen readers, contrast beyond monochrome) not yet verified.