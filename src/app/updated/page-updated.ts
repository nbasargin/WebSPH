import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, ElementRef, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { getPreset, PresetId } from '../../sph/updated/presets';
import { darkColors } from '../../sph/updated/rendering/canvas-renderer';
import { configFromParams } from '../../sph/updated/url-config';
import { ScenarioSheetComponent, ScenarioSheetData } from './scenario-sheet';
import { SimController } from './sim-controller';

/**
 * New UI (work in progress, see planning/new-ui.md): full-page canvas, top bar in the sky,
 * controls in the ground area below the domain – never on top of the water.
 * The URL (?scenario=… plus overrides) is read once; UI changes never update it.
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
      <button matButton="outlined" class="scenario" (click)="openSheet()">
        {{ ctl.preset().title }}
        <mat-icon iconPositionEnd>expand_more</mat-icon>
      </button>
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
      <p class="description">{{ ctl.preset().description }}</p>
    </div>
  `,
})
export class PageUpdatedComponent {
  protected readonly ctl = inject(SimController);
  protected readonly groundColor = darkColors.ground;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  constructor() {
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    const search = new URLSearchParams();
    for (const key of query.keys) for (const value of query.getAll(key)) search.append(key, value);
    const { config, selected, ignored } = configFromParams(search);
    this.ctl.config.set(config);

    afterNextRender(() => {
      this.ctl.init(this.canvas().nativeElement);
      if (ignored.length > 0) {
        this.snackBar.open(`Ignored URL parameters: ${ignored.join(', ')}`, 'OK', { duration: 8000 });
      }
      // landing page: scenario selection unless the URL selects a scenario
      if (!selected) this.openSheet();
    });
  }

  protected openSheet() {
    // paused while hidden behind the sheet; resumed if the sheet is closed without picking a scenario
    const wasRunning = this.ctl.running();
    if (wasRunning) this.ctl.toggle();
    const ref = this.dialog.open<ScenarioSheetComponent, ScenarioSheetData, PresetId>(ScenarioSheetComponent, {
      data: { selected: this.ctl.config().preset },
      panelClass: 'sph-full-screen-dialog',
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      maxHeight: '100dvh',
      autoFocus: 'dialog',
    });
    ref.afterClosed().subscribe((id) => {
      if (id) this.ctl.load(getPreset(id).config);
      else if (wasRunning) this.ctl.toggle();
    });
  }
}
