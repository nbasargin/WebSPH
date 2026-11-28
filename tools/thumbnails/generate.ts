/**
 * Renders the scenario card thumbnails: each preset simulated up to its thumbnailTime, drawn with the new UI renderer,
 * saved as public/thumbnails/<id>.webp via server.mjs. See README.md.
 */
import { Simulation } from '../../src/sph/original/simulation/simulation';
import { presets, simulationOptions } from '../../src/sph/updated/presets';
import { CanvasRenderer, MARGIN } from '../../src/sph/updated/rendering/canvas-renderer';

/** Output size: twice the card thumbnail size (2:1) for sharp images on high-DPI screens. */
const WIDTH = 720;
const HEIGHT = 360;
/**
 * Cropped from each side of the rendered view: removes the boundary margins (8 % of the view) and the outer parts of
 * the domain. The domain keeps its natural aspect ratio (50 % of 1.2 × 6 = 3.6 wide, 1.7 high: 340 px), the rest of
 * the height shows a thin ground strip below the domain.
 */
const CROP_SIDES = 0.25;

async function generate() {
  const status = document.getElementById('status')!;
  const renderWidth = Math.round(WIDTH / (1 - 2 * CROP_SIDES));
  for (const preset of presets) {
    if (preset.thumbnailTime === undefined) continue;
    const sim = new Simulation(simulationOptions(preset.config));
    while (sim.totalTime < preset.thumbnailTime && sim.nextTimeStep() > 0) sim.update();

    // full view (domain + margins), domain at its natural aspect ratio
    const full = document.createElement('canvas');
    full.width = renderWidth;
    full.height = HEIGHT;
    full.style.width = `${renderWidth / 2}px`;
    full.style.height = `${HEIGHT / 2}px`;
    // off-screen but laid out: the renderer uses the CSS size
    full.style.position = 'absolute';
    full.style.left = '-10000px';
    document.body.append(full);
    const b = sim.env.bounds;
    const margin = MARGIN * (b.xMax - b.xMin);
    const domainHeight = (renderWidth / ((b.xMax - b.xMin) * (1 + 2 * MARGIN))) * (b.yMax - b.yMin);
    new CanvasRenderer(full).render(sim.env, { top: 0, height: domainHeight / 2 }, { particles: false });

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.style.width = `${WIDTH / 2}px`;
    canvas.style.height = `${HEIGHT / 2}px`;
    canvas.title = `${preset.id} at ${sim.totalTime.toFixed(3)} s`;
    // section centered on thumbnailCenter (default: middle), but within the domain (no boundary visible)
    const toPx = (x: number) => ((x - b.xMin + margin) / (b.xMax - b.xMin + 2 * margin)) * renderWidth;
    const center = preset.thumbnailCenter ?? (b.xMin + b.xMax) / 2;
    const edge = 4; // px distance to the domain edges, where the boundary lines are drawn
    const left = Math.min(Math.max(toPx(center) - WIDTH / 2, toPx(b.xMin) + edge), toPx(b.xMax) - edge - WIDTH);
    canvas.getContext('2d')!.drawImage(full, left, 0, WIDTH, HEIGHT, 0, 0, WIDTH, HEIGHT);
    full.remove();
    document.getElementById('images')!.append(canvas);

    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/webp', 0.9));
    const response = await fetch(`/save/${preset.id}.webp`, { method: 'POST', body: blob });
    status.textContent += `${preset.id}: t = ${sim.totalTime.toFixed(3)} s, ${blob.size} bytes, ${response.status}\n`;
  }
  status.textContent += 'done\n';
}

generate();
