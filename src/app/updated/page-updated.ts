import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { getPreset, PresetId, SimConfig } from '../../sph/updated/presets';
import { darkColors } from '../../sph/updated/rendering/canvas-renderer';
import { configFromParams, paramsForConfig } from '../../sph/updated/url-config';
import { ScenarioSheetComponent, ScenarioSheetData } from './scenario-sheet';
import { SettingsPanelComponent } from './settings-panel';
import { SimController } from './sim-controller';

/**
 * New UI (work in progress, see planning/new-ui.md): top bar, canvas with the simulation below it,
 * controls below it on the ground-colored page – never on top of the water.
 * The URL (?scenario=… plus overrides) is read once; UI changes never update it.
 */
@Component({
  selector: 'sph-page-updated',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, RouterLink, SettingsPanelComponent],
  providers: [SimController],
  styleUrl: './page-updated.scss',
  host: { '[style.background]': 'groundColor' },
  template: `
    <header>
      <span class="brand">WebSPH</span>
      <button matButton="outlined" class="scenario" (click)="openSheet()" [title]="ctl.preset().title">
        <span class="scenario-title">{{ ctl.preset().title }}</span>
        <mat-icon iconPositionEnd>expand_more</mat-icon>
      </button>
      <span class="spacer"></span>
      <button matIconButton (click)="copyLink()" title="Copy link to this configuration" aria-label="Copy link">
        <mat-icon>link</mat-icon>
      </button>
      <a matIconButton routerLink="/original" title="Original thesis UI" aria-label="Original thesis UI">
        <mat-icon>history_edu</mat-icon>
      </a>
    </header>
    <canvas #canvas></canvas>
    <div class="dock">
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
        <button
          matIconButton
          [class.active]="settingsOpen()"
          (click)="settingsOpen.set(!settingsOpen())"
          title="Settings"
          aria-label="Settings"
          [attr.aria-expanded]="settingsOpen()"
        >
          <mat-icon>tune</mat-icon>
        </button>
      </div>
      <!-- settings replace the description; the panel is loaded when first opened (prefetched when idle) -->
      @defer (when settingsOpen(); prefetch on idle) {
        @if (settingsOpen()) {
          <sph-settings-panel
            class="panel"
            [config]="ctl.config()"
            [nextTimeStep]="ctl.nextTimeStep()"
            [showBoundary]="ctl.showBoundary()"
            (settingChange)="ctl.apply($event)"
            (showBoundaryChange)="ctl.setShowBoundary($event)"
            [(advanced)]="advancedOpen"
          />
        } @else {
          <p class="description">
            {{ ctl.description() }}
            @if (ctl.initialConditions(); as initial) {
              <br /><span class="initial">{{ initial }}</span>
            }
          </p>
        }
      } @placeholder {
        <p class="description">
          {{ ctl.description() }}
          @if (ctl.initialConditions(); as initial) {
            <br /><span class="initial">{{ initial }}</span>
          }
        </p>
      }
    </div>
  `,
})
export class PageUpdatedComponent {
  protected readonly ctl = inject(SimController);
  protected readonly groundColor = darkColors.ground;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly settingsOpen = signal(false);
  protected readonly advancedOpen = signal(false);

  constructor() {
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    const search = new URLSearchParams();
    for (const key of query.keys) for (const value of query.getAll(key)) search.append(key, value);
    const { config, selected, ignored } = configFromParams(search);
    this.ctl.config.set(config);
    this.ctl.onStopTimeReached = () =>
      this.snackBar.open('Stop time reached – reset, or change "Stop at" in the settings to continue', 'OK', {
        duration: 5000,
      });

    afterNextRender(() => {
      this.ctl.init(this.canvas().nativeElement);
      if (ignored.length > 0) {
        this.snackBar.open(`Ignored URL parameters: ${ignored.join(', ')}`, 'OK', { duration: 8000 });
      }
      // landing page: scenario selection unless the URL selects a scenario
      if (!selected) this.openSheet();
    });
  }

  /** Link to the current configuration: preset + settings that differ from it. */
  protected copyLink() {
    const url = new URL('?' + paramsForConfig(this.ctl.config()).toString(), document.baseURI).toString();
    navigator.clipboard.writeText(url).then(
      () => this.snackBar.open('Link copied', undefined, { duration: 3000 }),
      () => this.snackBar.open(url, 'OK'),
    );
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
      if (id === 'custom') this.openBuilder(wasRunning);
      else if (id) this.ctl.load(getPreset(id).config);
      else if (wasRunning) this.ctl.toggle();
    });
  }

  /** Custom simulation dialog (loaded on demand); starts with the current custom configuration or the defaults. */
  private async openBuilder(resumeOnCancel: boolean) {
    const { CustomBuilderComponent } = await import('./custom-builder');
    const current = this.ctl.config();
    const ref = this.dialog.open<InstanceType<typeof CustomBuilderComponent>, SimConfig, SimConfig>(
      CustomBuilderComponent,
      {
        data: current.preset === 'custom' ? current : getPreset('custom').config,
        width: '560px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: 'dialog',
      },
    );
    ref.afterClosed().subscribe((config) => {
      if (config) this.ctl.load(config);
      else if (resumeOnCancel) this.ctl.toggle();
    });
  }
}
