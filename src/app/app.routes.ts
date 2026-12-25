import { Routes } from '@angular/router';

const page = (name: string) => `${name} | Payday Planner`;

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  {
    path: 'today',
    title: page('Today'),
    loadComponent: () => import('./features/today/today').then((m) => m.Today),
  },
  {
    path: 'week',
    title: page('Week'),
    loadComponent: () => import('./features/week/week').then((m) => m.Week),
  },
  {
    path: 'money',
    title: page('Money'),
    loadComponent: () => import('./features/money/money').then((m) => m.Money),
  },
  {
    path: 'goals',
    title: page('Goals'),
    loadComponent: () => import('./features/goals/goals').then((m) => m.Goals),
  },
  {
    path: 'sign-in',
    title: page('Sign in'),
    loadComponent: () => import('./features/account/sign-in').then((m) => m.SignIn),
  },
  { path: '**', redirectTo: 'today' },
];
