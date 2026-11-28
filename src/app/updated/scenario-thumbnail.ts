import { afterNextRender, Component, DestroyRef, ElementRef, inject, input } from '@angular/core';
import { Simulation } from '../../sph/original/simulation/simulation';
import { Preset, simulationOptions } from '../../sph/updated/presets';
import { CanvasRenderer } from '../../sph/updated/rendering/canvas-renderer';

/** Static picture of the start state of a preset (placeholder until real screenshots exist). */
@Component({
  selector: 'sph-scenario-thumbnail',
  template: `<canvas></canvas>`,
  styles: `
    /* size is set by the parent */
    :host {
      display: block;
      position: relative;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
  `,
})
export class ScenarioThumbnailComponent {
  readonly preset = input.required<Preset>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const canvas = element.querySelector('canvas')!;
      const renderer = new CanvasRenderer(canvas);
      const sim = new Simulation(simulationOptions(this.preset().config));
      const draw = () => {
        if (canvas.clientWidth === 0) return;
        renderer.resize();
        const h = canvas.clientHeight;
        renderer.render(sim.env, { top: h * 0.08, height: h * 0.72 }, { particles: false });
      };
      const observer = new ResizeObserver(draw);
      observer.observe(canvas);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
