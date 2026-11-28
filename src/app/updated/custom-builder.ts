import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { distributionLabels, groundLabels, options } from '../../sph/updated/labels';
import { applyChange, SimConfig } from '../../sph/updated/presets';
import { SettingsPanelComponent } from './settings-panel';

/** Maximum in the builder (URLs allow up to MAX_PARTICLES): beyond that, the O(N²) simulation gets slow. */
const BUILDER_MAX_PARTICLES = 3000;

/**
 * Dialog for a custom simulation: start configuration (fixed once started) above the same settings as the panel.
 * Dialog data: initial configuration; result: configuration to start (undefined if cancelled).
 */
@Component({
  selector: 'sph-custom-builder',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSliderModule,
    SettingsPanelComponent,
  ],
  styleUrl: './custom-builder.scss',
  template: `
    <h2 mat-dialog-title>Custom simulation</h2>
    <mat-dialog-content>
      <div class="start">
        <div class="row">
          <span class="label">Particles</span>
          <div class="slider">
            <mat-slider min="100" [max]="maxParticles" step="50">
              <input
                matSliderThumb
                [value]="draft().particles"
                (input)="setParticles($event)"
                aria-label="Number of particles"
              />
            </mat-slider>
            <span class="value">{{ draft().particles }}</span>
          </div>
        </div>
        <div class="row">
          <span class="label">Initial water</span>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="select">
            <mat-select
              [value]="draft().distribution"
              (selectionChange)="update({ distribution: $event.value })"
              aria-label="Initial water"
            >
              @for (option of distributions; track option.value) {
                <mat-option [value]="option.value">{{ option.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <div class="row">
          <span class="label">Ground</span>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="select">
            <mat-select
              [value]="draft().ground"
              (selectionChange)="update({ ground: $event.value })"
              aria-label="Ground"
            >
              @for (option of grounds; track option.value) {
                <mat-option [value]="option.value">{{ option.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
      </div>
      <sph-settings-panel
        class="settings"
        [config]="draft()"
        (settingChange)="draft.set(applyChange(draft(), $event))"
        [(advanced)]="advanced"
      />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton mat-dialog-close>Cancel</button>
      <button matButton="filled" [mat-dialog-close]="draft()">Start</button>
    </mat-dialog-actions>
  `,
})
export class CustomBuilderComponent {
  protected readonly draft = signal<SimConfig>({ ...inject<SimConfig>(MAT_DIALOG_DATA), preset: 'custom' });
  protected readonly advanced = signal(false);
  protected readonly maxParticles = BUILDER_MAX_PARTICLES;
  protected readonly distributions = options(distributionLabels);
  protected readonly grounds = options(groundLabels);
  protected readonly applyChange = applyChange;

  protected update(change: Partial<Pick<SimConfig, 'particles' | 'distribution' | 'ground'>>) {
    this.draft.update((c) => ({ ...c, ...change }));
  }

  protected setParticles(event: Event) {
    this.update({ particles: (event.target as HTMLInputElement).valueAsNumber });
  }
}
