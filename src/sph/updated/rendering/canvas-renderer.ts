import { Environment } from '../../original/simulation/environment';
import { Bounds } from '../../original/simulation/simulation-options';

/** Fraction of the domain width shown beyond each boundary. */
export const MARGIN = 0.1;

/**
 * Surface samples across the domain (as in the thesis renderer), plus MARGIN * DOMAIN_SAMPLES per margin.
 * Fixed number: cost independent of the canvas size, boundaries fall exactly on samples.
 */
export const DOMAIN_SAMPLES = 500;
const MARGIN_SAMPLES = Math.round(MARGIN * DOMAIN_SAMPLES);

export interface SimColors {
  skyTop: string;
  skyBottom: string;
  water: string;
  waterDeep: string;
  ground: string;
  groundEdge: string;
  boundaryLine: string;
  movingRight: string;
  movingLeft: string;
  still: string;
}

export const darkColors: SimColors = {
  skyTop: '#0d1a26',
  skyBottom: '#1d3d52',
  water: '#45c6d8',
  waterDeep: '#0b4a55',
  ground: '#2e2620',
  groundEdge: '#a08a70',
  boundaryLine: '#9fb5b8',
  movingRight: '#ffb870',
  movingLeft: '#8fe3a0',
  still: '#e6f6f8',
};

/** Vertical placement of the domain (yMin..yMax) in CSS pixels; the ground continues below it. */
export interface DomainRect {
  top: number;
  height: number;
}

export interface DomainRectOptions {
  top: number;
  /** space to keep free below the domain, e.g. for controls */
  bottomSpace: number;
  /** domain height as fraction of the available height: stretched up to min (portrait), limited to max */
  minFraction: number;
  maxFraction: number;
}

/**
 * Domain rect with the natural aspect ratio for the given width, stretched or limited to fractions of the
 * available height (e.g. the viewport height).
 */
export function domainRect(width: number, height: number, b: Bounds, o: DomainRectOptions): DomainRect {
  const natural = (width / ((b.xMax - b.xMin) * (1 + 2 * MARGIN))) * (b.yMax - b.yMin);
  const available = height - o.top - o.bottomSpace;
  const h = Math.max(Math.min(natural, o.maxFraction * height, available), Math.min(o.minFraction * height, available));
  return { top: o.top, height: Math.max(0, h) };
}

/**
 * Renders the fluid with the 2D canvas API. The view covers the domain plus MARGIN on each side, showing the
 * boundary condition: solid = wall (optionally with the mirrored fluid), cyclic = dashed line with the fluid continued
 * from the other side. The canvas width is used completely; the ground fills everything below the fluid.
 *
 * Cost per frame as in the thesis renderer: (DOMAIN_SAMPLES + N) height evaluations (each O(N)) – surface samples
 * plus the exact height of every particle. The margins reuse these values (mirrored or shifted).
 */
export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly colors: SimColors = darkColors,
  ) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** Matches the canvas resolution to its CSS size and the device pixel ratio. */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /**
   * Renders the current state; the simulation smoothing length is also used for the fluid surface.
   * showBoundary: mirrored fluid over solid walls (cyclic continuation is always shown).
   */
  render(env: Environment, rect: DomainRect, options: { particles?: boolean; showBoundary?: boolean } = {}) {
    const { ctx, colors: col, canvas } = this;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (W === 0 || H === 0) return;
    const b = env.bounds;
    const t = env.state.time;
    const L = b.xMax - b.xMin;
    const m = MARGIN * L;
    const vx0 = b.xMin - m;
    const vx1 = b.xMax + m;
    const cyclic = env.boundary.type === 'cyclic';
    const showImages = cyclic || !!options.showBoundary;
    const px = (x: number) => ((x - vx0) / (vx1 - vx0)) * W;
    const py = (y: number) => rect.top + ((b.yMax - y) / (b.yMax - b.yMin)) * rect.height;

    // background in the ground color, covering all device pixels (also partially covered ones at the edges):
    // shapes drawn on top never leave antialiasing seams of another color
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = col.ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

    // surface samples: computed in the domain, copied into the margins (mirrored for solid, shifted for cyclic)
    const n = DOMAIN_SAMPLES + 2 * MARGIN_SAMPLES;
    const iMin = MARGIN_SAMPLES;
    const iMax = MARGIN_SAMPLES + DOMAIN_SAMPLES;
    const xs = new Float64Array(n + 1);
    const gs = new Float64Array(n + 1);
    const ys = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) xs[i] = vx0 + ((vx1 - vx0) * i) / n;
    xs[iMin] = b.xMin; // boundaries exactly on samples (no gap between water and wall)
    xs[iMax] = b.xMax;
    for (let i = iMin; i <= iMax; i++) {
      gs[i] = env.groundHeight(xs[i], t);
      ys[i] = gs[i] + env.fluidHeight(xs[i]);
    }
    for (let i = 0; i < iMin; i++) {
      const j = cyclic ? i + DOMAIN_SAMPLES : 2 * iMin - i;
      gs[i] = gs[j];
      ys[i] = ys[j];
    }
    for (let i = iMax + 1; i <= n; i++) {
      const j = cyclic ? i - DOMAIN_SAMPLES : 2 * iMax - i;
      gs[i] = gs[j];
      ys[i] = ys[j];
    }

    /** Path along the samples i0..i1 at heights top, back along bottom (or along the canvas bottom). */
    const band = (i0: number, i1: number, top: Float64Array, bottom?: Float64Array) => {
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) ctx.lineTo(px(xs[i]), py(top[i]));
      for (let i = i1; i >= i0; i--) ctx.lineTo(px(xs[i]), bottom ? py(bottom[i]) : H);
      ctx.closePath();
      ctx.fill();
    };
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    };

    // sky: above the ground surface; in solid margins only above the domain top (the wall is ground)
    const sky = ctx.createLinearGradient(0, 0, 0, rect.top + rect.height);
    sky.addColorStop(0, col.skyTop);
    sky.addColorStop(1, col.skyBottom);
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    if (cyclic) {
      for (let i = n; i >= 0; i--) ctx.lineTo(px(xs[i]), py(gs[i]));
    } else {
      ctx.lineTo(W, rect.top);
      ctx.lineTo(px(b.xMax), rect.top);
      for (let i = iMax; i >= iMin; i--) ctx.lineTo(px(xs[i]), py(gs[i]));
      ctx.lineTo(px(b.xMin), rect.top);
      ctx.lineTo(0, rect.top);
    }
    ctx.closePath();
    ctx.fill();

    // water: domain opaque, margins half transparent
    const water = ctx.createLinearGradient(0, rect.top, 0, rect.top + rect.height);
    water.addColorStop(0, col.water);
    water.addColorStop(1, col.waterDeep);
    ctx.fillStyle = water;
    band(iMin, iMax, ys, gs);
    if (showImages) {
      ctx.globalAlpha = cyclic ? 0.4 : 0.35;
      band(0, iMin, ys, gs);
      band(iMax, n, ys, gs);
      ctx.globalAlpha = 1;
    }

    // ground surface; solid: inner faces of the walls, cyclic: dashed boundary lines
    ctx.strokeStyle = col.groundEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = iMin; i <= iMax; i++) ctx.lineTo(px(xs[i]), py(gs[i]));
    ctx.stroke();
    if (cyclic) {
      ctx.strokeStyle = col.boundaryLine;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      line(px(b.xMin), rect.top, px(b.xMin), py(gs[iMin]));
      line(px(b.xMax), rect.top, px(b.xMax), py(gs[iMax]));
      ctx.setLineDash([]);
    } else {
      line(px(b.xMin), py(gs[iMin]), px(b.xMin), rect.top);
      line(px(b.xMax), py(gs[iMax]), px(b.xMax), rect.top);
    }

    // particles on the fluid surface (exact height), colored by speed; images in the margins half transparent
    if (options.particles === false) return;
    const particles = env.state.particles;
    let maxSpeed = 1e-9;
    for (let i = 0; i < particles.length; i++) maxSpeed = Math.max(maxSpeed, Math.abs(particles[i].speedX));
    const size = 1.6;
    const dot = (x: number, y: number, speed: number, alpha: number) => {
      const c = Math.sqrt(Math.abs(speed) / maxSpeed);
      ctx.globalAlpha = alpha * (0.35 + 0.65 * c);
      ctx.fillStyle = c < 0.05 ? col.still : speed > 0 ? col.movingRight : col.movingLeft;
      ctx.fillRect(px(x) - size / 2, py(y) - size / 2, size, size);
    };
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const y = env.groundHeight(p.posX, t) + env.fluidHeight(p.posX);
      dot(p.posX, y, p.speedX, 1);
      if (!showImages) continue;
      // images at the same height: mirrored (solid, opposite speed) or shifted by the domain width (cyclic)
      if (p.posX - b.xMin < m) dot(cyclic ? p.posX + L : 2 * b.xMin - p.posX, y, cyclic ? p.speedX : -p.speedX, 0.35);
      if (b.xMax - p.posX < m) dot(cyclic ? p.posX - L : 2 * b.xMax - p.posX, y, cyclic ? p.speedX : -p.speedX, 0.35);
    }
    ctx.globalAlpha = 1;
  }
}
