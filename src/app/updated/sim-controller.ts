import { computed, Injectable, OnDestroy, signal } from '@angular/core';
import { RenderLoop } from '../../sph/original/rendering/render-loop';
import { Simulation } from '../../sph/original/simulation/simulation';
import { describe, initialConditions } from '../../sph/updated/labels';
import {
  applyChange,
  getPreset,
  presets,
  SettingChange,
  SimConfig,
  simulationOptions,
} from '../../sph/updated/presets';
import { CanvasRenderer, domainRect } from '../../sph/updated/rendering/canvas-renderer';

/** Height of the top bar above the canvas, in CSS pixels. */
export const TOP_BAR_HEIGHT = 64;
/** The domain fills the canvas; space for the controls below it, in CSS pixels. */
const LAYOUT = { top: 0, bottomSpace: 120, minFraction: 0.35, maxFraction: 0.6 };

/**
 * State of the new UI and its connection to simulation and renderer: one simulation step per frame while running.
 * The canvas (below the top bar) is as high as the domain; the page continues below it in the ground color.
 */
@Injectable()
export class SimController implements OnDestroy {
  /** current configuration incl. runtime changes (used for reset and links) */
  readonly config = signal<SimConfig>(presets[0].config);
  readonly preset = computed(() => getPreset(this.config().preset));
  /** configuration at the start or last reset of the simulation (runtime settings may have changed since) */
  readonly startConfig = signal<SimConfig>(presets[0].config);
  readonly description = computed(() => describe(this.config()));
  readonly initialConditions = computed(() => initialConditions(this.startConfig()));
  readonly running = signal(false);
  readonly time = signal(0);
  readonly fps = signal(0);
  readonly nextTimeStep = signal(0);
  /** display only: mirrored fluid over solid walls (always shown for cyclic boundaries) */
  readonly showBoundary = signal(false);
  /** called when the simulation stops (or cannot start) because the stop time is reached */
  onStopTimeReached?: () => void;

  private canvas?: HTMLCanvasElement;
  private renderer?: CanvasRenderer;
  private sim?: Simulation;
  private resizeObserver?: ResizeObserver;
  private readonly onWindowResize = () => this.draw();
  private readonly loop = new RenderLoop((fps) => {
    this.fps.set(fps);
    this.step();
  });

  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new CanvasRenderer(canvas);
    // redraw in the next frame: drawing sets the canvas height, which would trigger the observer again in this pass
    this.resizeObserver = new ResizeObserver(() => requestAnimationFrame(() => this.draw()));
    this.resizeObserver.observe(canvas);
    // the domain height also depends on the window height
    window.addEventListener('resize', this.onWindowResize);
    this.reset();
  }

  ngOnDestroy() {
    this.loop.stop();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onWindowResize);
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
    } else {
      this.onStopTimeReached?.();
    }
  }

  /** Restores the start state; keeps the runtime settings. */
  reset() {
    this.stop();
    this.startConfig.set(this.config());
    this.sim = new Simulation(simulationOptions(this.config()));
    this.time.set(this.sim.totalTime);
    this.draw();
  }

  /** Changes a runtime setting of the running simulation; it is kept on reset and included in links. */
  apply(change: SettingChange) {
    this.config.update((c) => applyChange(c, change));
    const sim = this.sim;
    if (!sim) return;
    const c = this.config();
    switch (change.key) {
      case 'boundary':
        sim.env.setBoundaryType(c.boundary);
        break;
      case 'h':
        sim.env.setSmoothingLength(c.h);
        break;
      case 'integrator':
        sim.setIntegratorType(c.integrator);
        break;
      case 'timeStepping':
        sim.timeSteppingMode = c.timeStepping;
        break;
      case 'dt':
        sim.fixedTimeStep = c.dt;
        break;
      case 'dtLimit':
        sim.timeStepLimit = c.dtLimit > 0 ? c.dtLimit : -1;
        break;
      case 'maxTime':
        sim.maxTime = c.maxTime > 0 ? c.maxTime : -1;
        break;
    }
    this.draw();
  }

  setShowBoundary(show: boolean) {
    this.showBoundary.set(show);
    this.draw();
  }

  private stop() {
    this.loop.stop();
    this.running.set(false);
    this.fps.set(0);
  }

  private step() {
    if (!this.sim) return;
    if (this.sim.nextTimeStep() <= 0) {
      this.stop();
      this.onStopTimeReached?.();
      return;
    }
    this.sim.update();
    this.time.set(this.sim.totalTime);
    this.draw();
  }

  private draw() {
    if (!this.sim || !this.canvas || !this.renderer) return;
    this.nextTimeStep.set(this.sim.nextTimeStep());
    const available = window.innerHeight - TOP_BAR_HEIGHT;
    const rect = domainRect(this.canvas.clientWidth, available, this.sim.env.bounds, LAYOUT);
    this.canvas.style.height = `${Math.round(rect.height)}px`;
    this.renderer.resize();
    this.renderer.render(this.sim.env, rect, { showBoundary: this.showBoundary() });
  }
}
