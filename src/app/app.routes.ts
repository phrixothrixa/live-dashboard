import { Routes } from '@angular/router';
import { Dashboard } from './dashboard/dashboard';
import { Settings } from './settings/settings';

export const routes: Routes = [
  { path: '', title: 'Market | Live dashboard', component: Dashboard },
  { path: 'settings', title: 'Settings | Live dashboard', component: Settings },
  { path: '**', redirectTo: '' },
];
