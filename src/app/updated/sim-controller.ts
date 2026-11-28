import { computed, Injectable, OnDestroy, signal } from '@angular/core';
import { RenderLoop } from '../../sph/original/rendering/render-loop';
import { Simulation } from '../../sph/original/simulation/simulation';
import { getPreset, presets, SimConfig, simulationOptions } from '../../sph/updated/presets';
import { CanvasRenderer, DomainRect, domainRect } from '../../sph/updated/rendering/canvas-renderer';

/** Space for the top bar and the controls below the domain, in CSS pixels. */
const LAYOUT = { top: 64, bottomSpace: 120, minFraction: 0.35, maxFraction: 0.6 };

/**
 * State of the new UI and its connection to simulation and renderer: one simulation step per frame while running.
 * The canvas covers the whole page; the domain rect tells the page where the ground area starts.
 */
@Injectable()
export class SimController implements OnDestroy {
  readonly config = signal<SimConfig>(presets[0].config);
  readonly preset = computed(() => getPreset(this.config().preset));
  readonly running = signal(false);
  readonly time = signal(0);
  readonly fps = signal(0);
  readonly domain = signal<DomainRect>({ top: LAYOUT.top, height: 0 });

  private canvas?: HTMLCanvasElement;
  private renderer?: CanvasRenderer;
  private sim?: Simulation;
  private resizeObserver?: ResizeObserver;
  private readonly loop = new RenderLoop((fps) => {
    this.fps.set(fps);
    this.step();
  });

  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new CanvasRenderer(canvas);
    this.resizeObserver = new ResizeObserver(() => this.draw());
    this.resizeObserver.observe(canvas);
    this.reset();
  }

  ngOnDestroy() {
    this.loop.stop();
    this.resizeObserver?.disconnect();
  }

  /** New simulation from a configuration (start configuration + runtime settings). */
  load(config: SimConfig) {
    this.config.set({ ...config });
    this.reset();
  }

  toggle() {
    if (!this.sim) return;
    if (this.running()) {
      this.stop();
    } else if (this.sim.nextTimeStep() > 0) {
      this.running.set(true);
      this.loop.start();
    }
  }

  /** Restores the start state; keeps the runtime settings. */
  reset() {
    this.stop();
    this.sim = new Simulation(simulationOptions(this.config()));
    this.time.set(this.sim.totalTime);
    this.draw();
  }

  private stop() {
    this.loop.stop();
    this.running.set(false);
    this.fps.set(0);
  }

  private step() {
    if (!this.sim || this.sim.nextTimeStep() <= 0) {
      this.stop();
      return;
    }
    this.sim.update();
    this.time.set(this.sim.totalTime);
    this.draw();
  }

  private draw() {
    if (!this.sim || !this.canvas || !this.renderer) return;
    this.renderer.resize();
    const rect = domainRect(this.canvas.clientWidth, this.canvas.clientHeight, this.sim.env.bounds, LAYOUT);
    this.domain.set(rect);
    this.renderer.render(this.sim.env, rect);
  }
}
