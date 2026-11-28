# Scenario thumbnails

Generates `public/thumbnails/<preset>.webp` for the scenario cards: each preset is simulated up to its `thumbnailTime`
(`src/sph/updated/presets.ts`) and drawn with the new UI renderer. Run again after changing presets or the renderer.

```sh
npx esbuild tools/thumbnails/generate.ts --bundle --format=esm --outfile=tools/thumbnails/dist/generate.js
node tools/thumbnails/server.mjs
```

Then open http://localhost:4301/ and wait for "done".
