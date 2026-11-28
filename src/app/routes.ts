import { Routes } from '@angular/router';
import { PageOriginalComponent } from './original/page-original';
import { PageUpdatedComponent } from './updated/page-updated';

export const routes: Routes = [
  { path: '', component: PageUpdatedComponent },
  { path: 'original', component: PageOriginalComponent },
  { path: '**', redirectTo: '' },
];
