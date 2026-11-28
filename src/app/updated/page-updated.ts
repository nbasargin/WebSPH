import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, ElementRef, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { darkColors } from '../../sph/updated/rendering/canvas-renderer';
import { SimController } from './sim-controller';

/**
 * New UI (work in progress, see planning/new-ui.md): full-page canvas, top bar in the sky,
 * controls in the ground area below the domain – never on top of the water.
 */
@Component({
  selector: 'sph-page-updated',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, RouterLink],
  providers: [SimController],
  styleUrl: './page-updated.scss',
  host: { '[style.background]': 'groundColor' },
  template: `
    <canvas #canvas></canvas>
    <header>
      <span class="brand">WebSPH</span>
      <span class="scenario">{{ ctl.scenario().name }}</span>
      <span class="spacer"></span>
      <a matIconButton routerLink="/original" title="Original thesis UI" aria-label="Original thesis UI">
        <mat-icon>history_edu</mat-icon>
      </a>
    </header>
    <div class="dock" [style.margin-top.px]="ctl.domain().top + ctl.domain().height">
      <div class="controls">
        <button matIconButton (click)="ctl.reset()" title="Reset" aria-label="Reset">
          <mat-icon>replay</mat-icon>
        </button>
        <button
          matFab
          (click)="ctl.toggle()"
          [title]="ctl.running() ? 'Pause' : 'Play'"
          [attr.aria-label]="ctl.running() ? 'Pause' : 'Play'"
        >
          <mat-icon>{{ ctl.running() ? 'pause' : 'play_arrow' }}</mat-icon>
        </button>
        <div class="time">
          <span>{{ ctl.time() | number: '1.2-2' }} s</span>
          <span class="fps">{{ ctl.running() ? (ctl.fps() | number: '1.0-0') : '–' }} fps</span>
        </div>
      </div>
      <p class="description">{{ ctl.scenario().description }}</p>
    </div>
  `,
})
export class PageUpdatedComponent {
  protected readonly ctl = inject(SimController);
  protected readonly groundColor = darkColors.ground;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    afterNextRender(() => this.ctl.init(this.canvas().nativeElement));
  }
}
