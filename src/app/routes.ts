import { Routes } from '@angular/router';
import { PageUpdatedComponent } from './updated/page-updated';

export const routes: Routes = [
  { path: '', component: PageUpdatedComponent },
  // thesis UI is rarely visited: loaded on demand
  { path: 'original', loadComponent: () => import('./original/page-original').then((m) => m.PageOriginalComponent) },
  { path: '**', redirectTo: '' },
];
