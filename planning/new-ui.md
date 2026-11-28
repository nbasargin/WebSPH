# New UI (step 5, part of v2.0.0)

Simple to use and to showcase: pick a scenario with one click, hit play. Full control in a custom mode that still looks clean.

## Routes and URL

- `/` – new UI: scenario cards, then the simulation view. `/original` – thesis UI, unchanged.
- `/?scenario=<preset>` selects a preset; further query parameters override it, e.g. `?scenario=wet-dam-break&particles=2000`.
- `scenario=custom` is a preset with default values, configured by the custom builder or by parameters.
- Parameter names and values in kebab-case. Particle distribution and ground shape are separate parameters
  (`distribution`, `ground`). Invalid or unknown parameters are ignored with a short notice.
- The URL is read once on load. UI changes do not update it (avoids edge cases like switching integrators mid-run).
- "Copy link" button: URL of the current preset plus all settings that differ from that preset
  (start configuration and runtime settings). Settings equal to the preset default are omitted.

## Simulation lifecycle

- Start configuration: particle count, distribution, ground (and initial boundary, h). Fixed once the simulation exists;
  changed only in the custom builder before starting, or by URL. Presets use a fixed particle count.
- Runtime settings, in a collapsible panel:
  - basic: smoothing length, boundary, stop at
  - advanced (collapsed): time stepping (mode Fixed / Stable / Fast, one slider in seconds – "Value" for fixed,
    "Limit to" with checkbox for the dynamic modes, same row layout in all modes – and the next time step, both with
    4 decimals), integrator, "Show boundary condition" checkbox (see boundary visualization)
- While the settings are hidden, the description is shown in their place: scenario text, plus the initial conditions
  that differ from the preset (from a link or the builder; custom: always the start configuration), e.g.
  "Modified initial conditions: 1000 particles, initial boundary: cyclic." They describe the start or last reset –
  runtime changes appear only after the next reset, when the simulation really starts with them.
- The custom builder shows the start configuration (particles, initial water, ground) above the same settings form.
- All domains have the same size (6 × 1.7, thesis: 6 × 1.4924, more room above the water; display only), so the
  canvas size never changes between scenarios; custom simulations shift the y range per ground type (like the
  presets with that ground).
- One smoothing length for simulation and visualization, constant particle size: no rendering settings.
- New UI presets are defined separately from the thesis scenarios (which stay unchanged for `/original` and the
  reference tests). Fluid separation uses h = 0.05 instead of 0.025 (thesis: rendered with 0.085) to avoid very thin peaks.
- Reset restores the start state and time, keeps the runtime settings (as in the thesis UI).

## Layout

Chosen from mockups: variant A ("immersive").

- Top bar above the canvas (own background): scenario chip (opens the selection), copy link, link to the thesis UI.
- Canvas below it, as high as the domain (like the thesis UI): water above the domain top is cut off, it never
  reaches into the top bar. The page below continues in the ground color, so canvas and page blend. Controls never
  cover the water.
- Below the canvas: reset, play/pause (FAB), simulation time, FPS, settings toggle; settings panel below.
- Domain height: natural aspect ratio, limited so the controls stay visible; taller in portrait. Page scrolls if the
  settings do not fit.
- Desktop first; on mobile at least "pick a preset, play" must work well.

## Scenario selection

- Opaque full-page sheet (no simulation shining through), open on landing without `?scenario`.
- Cards with thumbnail and short explanation, one click starts. "Custom" is one of the cards and opens the builder
  (particle count, distribution, ground, boundary, h, integrator, time stepping).
- Thumbnails: static images rendered at a chosen simulation time per preset (no live previews), see slice 7.

## Analytical validation

Not part of the new UI: the analytical dam break solution stays in the thesis UI (`/original`), which is about
validating the SPH results; the new UI focuses on ease of use. A line plus its setting, hint and applicability checks
confused new users more than it helped.

## Boundary visualization

The view shows ~10% of the domain width beyond each side (the ghost zone alone, 2h, is too small to see).

- Solid: wall in ground color from the domain top down to the ground, inner face outlined like the ground surface.
  The mirrored fluid is drawn half transparent over the wall only if "Show boundary condition" is checked (default off).
  Heights near the wall are always computed with the mirrored particles – only the drawing changes.
- Cyclic: no wall, a thin line marks the boundary; the fluid continues with the opposite side. "Show boundary
  condition" is checked and disabled (hint: always shown for cyclic boundaries).
- Visual settings like this are not part of the copied link.
- Rendering cost as in the thesis renderer: (500 + N) height evaluations of O(N) – 500 surface samples across the
  domain (`env.fluidHeight`) plus the exact height of every particle. Margins reuse these values (mirrored/shifted).
  Faster height evaluation comes with the faster simulation (step 6). Known limit (kept, as in the thesis): 500
  samples are too few for very small smoothing lengths (e.g. fluid separation with h = 0.01 shows artifacts). Detailed benchmarks (Firefox, Chrome, vs. thesis
  UI) are still open; before this, the new UI used up to 900 samples incl. margins and felt slower.
- Drawing order: ground color over the whole canvas, sky above the ground surface, water, lines – no antialiasing
  seams between shapes of the same color.
- Limitation: cyclic boundary with different ground heights at both ends is a discontinuity – drawn as is
  (abrupt ground step, particles teleport up or down when crossing, gaining or losing energy).
  Idea for later: offset the continuation by the height difference so the ground appears continuous
  (left height 0, right height 1 → continuation on the right drawn 1 higher).

## Look

Angular Material 3 matching `homepage`: dark scheme, cyan palette, Fira Sans. Simulation colors adapted to the theme,
sky (dark blue) and ground (dark brown) clearly distinct. Light theme only if cheap.
No speed coloring of particles; a better direction visualization is an idea: [`ideas/flow-visualization.md`](ideas/flow-visualization.md).

## Architecture

- New renderer in `src/sph/updated/rendering/` with the 2D canvas API (as in the mockup) for the full-screen layout
  and boundary visualization; original WebGL renderer untouched.
- Uses the original O(N²) simulation; the faster one from step 6 replaces it later.
- Thesis UI styles scoped to `/original` (currently global in `src/styles.scss`).

## Workflow

1. ✅ Standalone HTML mockups with the real simulation, compared on desktop and mobile. The final one is kept in
   [`mockups/`](mockups/) as reference for the Angular implementation.
2. Implementation on branch `new-ui` in small reviewable slices:
   1. ✅ Routing (`/` new UI placeholder, `/original` thesis UI), Material theme, thesis styles scoped to `/original`.
   2. ✅ Canvas (2D canvas renderer incl. boundary visualization) + play/pause.
   3. ✅ Scenario sheet + URL presets (Custom card hidden until the builder exists).
   4. ✅ Settings panel (loaded on demand) + copy link + boundary visualization refinement.
   5. ✅ Custom builder (dialog loaded on demand, shares the settings form with the panel).
   6. ❌ Analytical line – dropped after trying it (see analytical validation).
   7. ✅ Thumbnails: static images `public/thumbnails/<preset>.webp` (720 × 360, 2:1), generated by
      `tools/thumbnails` at each preset's `thumbnailTime`: dam breaks and collapsing column at 0 s, slope 7.5 s,
      tilting ground 3.5 s, fluid separation 5 s. Section: 50 % of the view width (no boundaries), centered on the
      domain or on `thumbnailCenter` (collapsing column: x = 0.5) within the domain; natural aspect ratio, thin
      ground strip below the domain.
3. Claude checks slices in Chrome (Claude in Chrome extension) at several widths; the user reviews with `npm start`.
