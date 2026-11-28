import { Environment } from '../../original/simulation/environment';
import { Bounds } from '../../original/simulation/simulation-options';
import { cubic1D } from '../../original/simulation/smoothing-kernel';

/** Fraction of the domain width shown beyond each boundary. */
export const MARGIN = 0.1;

export interface SimColors {
  skyTop: string;
  skyBottom: string;
  water: string;
  waterDeep: string;
  ground: string;
  groundEdge: string;
  wall: string;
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
  wall: '#5b6066',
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
  /** domain height as fraction of the canvas height: stretched up to min (portrait), limited to max */
  minFraction: number;
  maxFraction: number;
}

/** Domain rect with the natural aspect ratio, stretched or limited to fractions of the canvas height. */
export function domainRect(width: number, height: number, b: Bounds, o: DomainRectOptions): DomainRect {
  const natural = (width / ((b.xMax - b.xMin) * (1 + 2 * MARGIN))) * (b.yMax - b.yMin);
  const available = height - o.top - o.bottomSpace;
  const h = Math.max(Math.min(natural, o.maxFraction * height, available), Math.min(o.minFraction * height, available));
  return { top: o.top, height: Math.max(0, h) };
}

/**
 * Renders the fluid with the 2D canvas API. The view covers the domain plus MARGIN on each side, showing the
 * boundary condition: solid = wall with the mirrored fluid, cyclic = dashed line with the fluid continued from the
 * other side. The canvas width is used completely; the ground fills everything below the fluid.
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

  /** Renders the current state; the simulation smoothing length is also used for the fluid surface. */
  render(env: Environment, rect: DomainRect, options: { particles?: boolean } = {}) {
    const h = env.smoothingLength;
    const { ctx, colors: col } = this;
    const W = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    if (W === 0 || H === 0) return;
    const dpr = this.canvas.width / W;
    const b = env.bounds;
    const t = env.state.time;
    const L = b.xMax - b.xMin;
    const m = MARGIN * L;
    const vx0 = b.xMin - m;
    const vx1 = b.xMax + m;
    const cyclic = env.boundary.type === 'cyclic';
    const px = (x: number) => ((x - vx0) / (vx1 - vx0)) * W;
    const py = (y: number) => rect.top + ((b.yMax - y) / (b.yMax - b.yMin)) * rect.height;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, rect.top + rect.height);
    sky.addColorStop(0, col.skyTop);
    sky.addColorStop(1, col.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // particle positions incl. images beyond the boundaries: mirrored (solid) or shifted (cyclic)
    const particles = env.state.particles;
    const reach = m + 2 * h;
    const positions: number[] = [];
    for (let i = 0; i < particles.length; i++) {
      const x = particles[i].posX;
      positions.push(x);
      if (x - b.xMin < reach) positions.push(cyclic ? x + L : 2 * b.xMin - x);
      if (b.xMax - x < reach) positions.push(cyclic ? x - L : 2 * b.xMax - x);
    }
    const volume = env.particleVolume;
    const fluid = (x: number) => {
      let sum = 0;
      for (let i = 0; i < positions.length; i++) sum += cubic1D(x - positions[i], h);
      return sum * volume;
    };
    // ground beyond the boundary: mirrored (solid) or continued from the other side (cyclic, discontinuity as is)
    const inside = (x: number) =>
      x < b.xMin ? (cyclic ? x + L : 2 * b.xMin - x) : x > b.xMax ? (cyclic ? x - L : 2 * b.xMax - x) : x;
    const ground = (x: number) => env.groundHeight(inside(x), t);

    const n = Math.min(900, Math.round(W));
    const xs: number[] = [];
    const gs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = vx0 + ((vx1 - vx0) * i) / n;
      const g = ground(x);
      xs.push(x);
      gs.push(g);
      ys.push(g + fluid(x));
    }
    const water = ctx.createLinearGradient(0, rect.top, 0, rect.top + rect.height);
    water.addColorStop(0, col.water);
    water.addColorStop(1, col.waterDeep);

    /** Filled area between top and bottom (canvas bottom if omitted) for sample indices i0..i1. */
    const band = (i0: number, i1: number, top: number[], bottom?: number[]) => {
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) ctx.lineTo(px(xs[i]), py(top[i]));
      for (let i = i1; i >= i0; i--) ctx.lineTo(px(xs[i]), bottom ? py(bottom[i]) : H);
      ctx.closePath();
      ctx.fill();
    };
    const iMin = Math.ceil(((b.xMin - vx0) / (vx1 - vx0)) * n);
    const iMax = Math.floor(((b.xMax - vx0) / (vx1 - vx0)) * n);

    // domain: water, ground, ground edge
    ctx.fillStyle = water;
    band(iMin, iMax, ys, gs);
    ctx.fillStyle = col.ground;
    band(iMin, iMax, gs);
    ctx.strokeStyle = col.groundEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = iMin; i <= iMax; i++) ctx.lineTo(px(xs[i]), py(gs[i]));
    ctx.stroke();

    // margins
    for (const [i0, i1, xb] of [
      [0, iMin, b.xMin],
      [iMax, n, b.xMax],
    ]) {
      if (cyclic) {
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = col.ground;
        band(i0, i1, gs);
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = water;
        band(i0, i1, ys, gs);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = col.boundaryLine;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px(xb), rect.top);
        ctx.lineTo(px(xb), H);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = col.wall;
        ctx.fillRect(px(xs[i0]), rect.top, px(xs[i1]) - px(xs[i0]), H - rect.top);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = water;
        band(i0, i1, ys, gs);
        ctx.globalAlpha = 1;
      }
    }

    // particles on the fluid surface, colored by speed; images in the margins half transparent
    if (options.particles === false) return;
    let maxSpeed = 1e-9;
    for (let i = 0; i < particles.length; i++) maxSpeed = Math.max(maxSpeed, Math.abs(particles[i].speedX));
    const size = 1.6;
    const dot = (x: number, speed: number, alpha: number) => {
      const c = Math.sqrt(Math.abs(speed) / maxSpeed);
      ctx.globalAlpha = alpha * (0.35 + 0.65 * c);
      ctx.fillStyle = c < 0.05 ? col.still : speed > 0 ? col.movingRight : col.movingLeft;
      ctx.fillRect(px(x) - size / 2, py(ground(x) + fluid(x)) - size / 2, size, size);
    };
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      dot(p.posX, p.speedX, 1);
      if (p.posX - b.xMin < m) dot(cyclic ? p.posX + L : 2 * b.xMin - p.posX, cyclic ? p.speedX : -p.speedX, 0.35);
      if (b.xMax - p.posX < m) dot(cyclic ? p.posX - L : 2 * b.xMax - p.posX, cyclic ? p.speedX : -p.speedX, 0.35);
    }
    ctx.globalAlpha = 1;
  }
}
