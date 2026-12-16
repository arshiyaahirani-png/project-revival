<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The whole simulator is one page (`src/routes/index.tsx`); its pieces live in `src/components/sim/`, body data and physics formulas in `src/data/bodies.ts`, three.js helpers in `src/three/`. Why: migrated 1:1 from a single-screen Vite app.
- `Scene.tsx` (three.js) is loaded only with `React.lazy` behind `<ClientOnly>`; never import it statically from a route. Why: it needs WebGL/canvas, which do not exist during server rendering.
- Everything the three.js scene creates (labels, textures, listeners) must be cleaned up on unmount. Why: double mounts previously duplicated floating labels.
- Textures are procedural canvases; do not add image assets for bodies. Why: keeps the app asset-free and offline-friendly.
- Sim components keep the imported cosmic palette as Tailwind color utilities (cyan/slate/amber); app-wide tokens in `src/styles.css` are dark-only. Why: preserves the original look exactly.
- Offline support: `vite-plugin-pwa` (generateSW, config in `vite.config.ts`), registered only by `src/pwa/register-sw.ts`, which refuses dev, iframes and Lovable preview hosts; the manifest is the static `public/manifest.webmanifest`. Why: a service worker in previews serves stale builds.
- Physics formulas are covered by `src/test/physics.test.ts`; update it when a formula changes.
- The Stellar Mass & Collapse sandbox never mutates `BODIES`: `sandboxBody()` in `src/data/bodies.ts` derives the simulated star, the route holds the `SandboxState`, and `Scene.tsx` only reads it (black-hole visuals in `src/three/blackHole.ts`). Why: Reset Body must restore the exact catalog values.
- Star surfaces animate on a budget (the star in focus every frame, two others in rotation) and new distant stars set `noLight`. Why: redrawing every star texture each frame is too slow with 13 stars.
- Catalog black holes are `BODIES` entries with `blackHole: true`, `collapsed: true`, `luminous: false` and `radiusM === rsM`; `Scene.tsx` draws them with `buildBlackHole()` plus an unseen pick sphere. Why: panels already treat `collapsed` bodies as horizons, and the collapse sandbox is offered only for luminous stars.
- Collapse is driven by one `collapseProgress` (0–1, `useCollapseProgress` in `src/hooks/use-collapse-progress.ts`, started by the route): panels derive the mid-collapse body with `sandboxBody(..., progress)` / `presetCollapseBody()` and `Scene.tsx` reads the same number through a ref. Why: visuals and physics readouts must change together with no pop.
- Scene labels are placed per frame: selected and hovered always show; others hide when they overlap a placed label or any `[data-hud]` element. Mark every new overlay panel with `data-hud`. Why: labels must never collide with each other or with panels.
- A sandbox star's radius follows `SANDBOX_RADIUS_EXPONENT` in `src/data/bodies.ts` (physics readout and drawn size alike); never scale the radius elsewhere. Why: the user's reference code keeps catalog radii fixed until collapse.
