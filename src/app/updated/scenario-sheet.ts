import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { PresetId, presets } from '../../sph/updated/presets';
import { ScenarioThumbnailComponent } from './scenario-thumbnail';

export interface ScenarioSheetData {
  selected: PresetId;
}

/** Full-screen scenario selection: one card per preset (custom opens the builder), dialog result = preset id. */
@Component({
  selector: 'sph-scenario-sheet',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, ScenarioThumbnailComponent],
  styleUrl: './scenario-sheet.scss',
  template: `
    <div class="inner">
      <header>
        <div>
          <h1>1D shallow water, simulated with particles</h1>
          <p>Pick a scenario and press play.</p>
        </div>
        <button matIconButton mat-dialog-close aria-label="Close"><mat-icon>close</mat-icon></button>
      </header>
      <div class="cards">
        @for (preset of presets; track preset.id) {
          <button class="card" [class.selected]="preset.id === data.selected" (click)="dialogRef.close(preset.id)">
            @if (preset.id === 'custom') {
              <span class="thumbnail custom"><mat-icon>tune</mat-icon></span>
            } @else {
              <sph-scenario-thumbnail class="thumbnail" [preset]="preset" />
            }
            <span class="title">{{ preset.title }}</span>
            <span class="description">{{ preset.description }}</span>
          </button>
        }
      </div>
    </div>
  `,
})
export class ScenarioSheetComponent {
  protected readonly dialogRef = inject<MatDialogRef<ScenarioSheetComponent, PresetId>>(MatDialogRef);
  protected readonly data = inject<ScenarioSheetData>(MAT_DIALOG_DATA);
  protected readonly presets = presets;
}
