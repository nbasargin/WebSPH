import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

/** New UI (work in progress, see planning/new-ui.md). */
@Component({
  selector: 'sph-page-updated',
  imports: [MatButtonModule, RouterLink],
  template: `
    <h1>WebSPH</h1>
    <p>1D shallow water equations, simulated with particles. The new UI is work in progress.</p>
    <a matButton="filled" routerLink="/original">Original thesis UI</a>
  `,
  styles: `
    :host {
      display: block;
      padding: var(--glob-spacing-l);
    }
    h1 {
      font: var(--mat-sys-headline-medium);
      margin: 0 0 var(--glob-spacing-m);
    }
  `,
})
export class PageUpdatedComponent {}
