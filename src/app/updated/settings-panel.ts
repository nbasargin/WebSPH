import { DecimalPipe } from '@angular/common';
import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { integratorLabels, options } from '../../sph/updated/labels';
import { RuntimeSetting, SettingChange, SimConfig } from '../../sph/updated/presets';

/**
 * Runtime settings of the simulation: basic (smoothing length, boundary, stop time) and
 * advanced (time stepping, integrator, boundary display), see planning/new-ui.md.
 * Shows a configuration and emits changes; used by the settings panel and the custom builder.
 * Rows for the next time step and the boundary display are only shown if their inputs are set.
 */
@Component({
  selector: 'sph-settings-panel',
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSliderModule,
  ],
  styleUrl: './settings-panel.scss',
  template: `
    <div class="row">
      <span class="label">Smoothing length</span>
      <div class="slider">
        <mat-slider min="0.005" max="0.1" step="0.001">
          <input matSliderThumb [value]="c().h" (input)="setNumber('h', $event)" aria-label="Smoothing length" />
        </mat-slider>
        <span class="value">{{ c().h | number: '1.3-3' }}</span>
      </div>
    </div>

    <div class="row">
      <span class="label">Boundary</span>
      <mat-button-toggle-group
        [value]="c().boundary"
        (change)="set('boundary', $event.value)"
        hideSingleSelectionIndicator
        aria-label="Boundary"
      >
        <mat-button-toggle value="solid">Solid</mat-button-toggle>
        <mat-button-toggle value="cyclic">Cyclic</mat-button-toggle>
      </mat-button-toggle-group>
    </div>

    <div class="row">
      <span class="label">Stop at</span>
      <div class="inline">
        <mat-checkbox [checked]="c().maxTime > 0" (change)="setStopEnabled($event.checked)" aria-label="Stop at" />
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="number">
          <input
            matInput
            type="number"
            min="0"
            step="0.5"
            [value]="stopTime()"
            [disabled]="c().maxTime <= 0"
            (change)="setStopTime($event)"
            aria-label="Stop time in seconds"
          />
          <span matTextSuffix>s</span>
        </mat-form-field>
      </div>
    </div>

    <button matButton class="advanced-toggle" (click)="advanced.set(!advanced())" [attr.aria-expanded]="advanced()">
      <mat-icon>{{ advanced() ? 'expand_less' : 'expand_more' }}</mat-icon>
      Advanced
    </button>

    @if (advanced()) {
      <div class="row">
        <span class="label">Time step</span>
        <mat-button-toggle-group
          [value]="c().timeStepping"
          (change)="set('timeStepping', $event.value)"
          hideSingleSelectionIndicator
          aria-label="Time stepping mode"
        >
          <mat-button-toggle value="fixed">Fixed</mat-button-toggle>
          <mat-button-toggle value="dyn-stable">Stable</mat-button-toggle>
          <mat-button-toggle value="dyn-fast">Fast</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      <!-- same structure in all modes (checkbox only hidden for fixed), so switching does not move the layout -->
      <div class="row">
        <span class="label inline">
          <mat-checkbox
            [class.invisible]="fixed()"
            [checked]="c().dtLimit > 0"
            (change)="setLimitEnabled($event.checked)"
            aria-label="Limit the time step"
          />
          {{ fixed() ? 'Value' : 'Limit to' }}
        </span>
        <div class="slider">
          <mat-slider min="0.0001" max="0.01" step="0.0001" [disabled]="!fixed() && c().dtLimit <= 0">
            <input
              matSliderThumb
              [value]="fixed() ? c().dt : limit()"
              (input)="setNumber(fixed() ? 'dt' : 'dtLimit', $event)"
              [attr.aria-label]="fixed() ? 'Fixed time step' : 'Time step limit'"
            />
          </mat-slider>
          <span class="value">{{ (fixed() ? c().dt : limit()) | number: '1.4-4' }} s</span>
        </div>
      </div>

      @if (nextTimeStep() !== undefined) {
        <div class="row">
          <span class="label">Next time step</span>
          <span class="value">{{ nextTimeStep() | number: '1.4-4' }} s</span>
        </div>
      }

      <div class="row">
        <span class="label">Integrator</span>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="select">
          <mat-select
            [value]="c().integrator"
            (selectionChange)="set('integrator', $event.value)"
            aria-label="Integrator"
          >
            @for (option of integrators; track option.value) {
              <mat-option [value]="option.value">{{ option.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (showBoundary() !== undefined) {
        <div class="row">
          <mat-checkbox
            [checked]="cyclic() || showBoundary()"
            [disabled]="cyclic()"
            (change)="showBoundaryChange.emit($event.checked)"
          >
            Show boundary condition
          </mat-checkbox>
          <!-- visible hint instead of a tooltip: disabled controls get no mouse events, and touch has no hover -->
          @if (cyclic()) {
            <span class="hint">Always shown for cyclic boundaries</span>
          }
        </div>
      }
    }
  `,
})
export class SettingsPanelComponent {
  readonly config = input.required<SimConfig>();
  /** shown if set (not for the custom builder, where no simulation exists yet) */
  readonly nextTimeStep = input<number>();
  /** display option, shown if set */
  readonly showBoundary = input<boolean>();
  /** advanced section expanded (kept by the parent while the panel is hidden) */
  readonly advanced = model(false);
  readonly settingChange = output<SettingChange>();
  readonly showBoundaryChange = output<boolean>();

  protected readonly c = this.config;
  protected readonly fixed = computed(() => this.c().timeStepping === 'fixed');
  protected readonly cyclic = computed(() => this.c().boundary === 'cyclic');
  /** last used values, shown while the stop time or the limit is disabled */
  protected readonly stopTime = linkedSignal<number, number>({
    source: () => this.c().maxTime,
    computation: (maxTime, previous) => (maxTime > 0 ? maxTime : (previous?.value ?? 5)),
  });
  protected readonly limit = linkedSignal<number, number>({
    source: () => this.c().dtLimit,
    computation: (dtLimit, previous) => (dtLimit > 0 ? dtLimit : (previous?.value ?? 0.005)),
  });

  protected readonly integrators = options(integratorLabels);

  protected set<K extends RuntimeSetting>(key: K, value: SimConfig[K]) {
    this.settingChange.emit({ key, value } as SettingChange);
  }

  protected setNumber(key: 'h' | 'dt' | 'dtLimit', event: Event) {
    this.set(key, (event.target as HTMLInputElement).valueAsNumber);
  }

  protected setStopEnabled(enabled: boolean) {
    this.set('maxTime', enabled ? this.stopTime() : 0);
  }

  protected setStopTime(event: Event) {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    if (value > 0) this.set('maxTime', value);
  }

  protected setLimitEnabled(enabled: boolean) {
    this.set('dtLimit', enabled ? this.limit() : 0);
  }
}
