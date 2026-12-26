import { Routes } from '@angular/router';

const page = (name: string) => `${name} | Planora`;

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/public/public-page').then((m) => m.PublicPage),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Planora: your whole day in one calm place',
        loadComponent: () => import('./features/public/landing').then((m) => m.Landing),
      },
      {
        path: 'sign-in',
        title: page('Sign in'),
        loadComponent: () => import('./features/account/sign-in').then((m) => m.SignIn),
      },
      {
        path: 'pricing',
        title: page('Pricing'),
        loadComponent: () => import('./features/public/pricing').then((m) => m.Pricing),
      },
      {
        path: 'privacy',
        title: page('Privacy'),
        loadComponent: () => import('./features/public/privacy').then((m) => m.Privacy),
      },
      {
        path: 'terms',
        title: page('Terms'),
        loadComponent: () => import('./features/public/terms').then((m) => m.Terms),
      },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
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
        path: 'habits',
        title: page('Habits'),
        loadComponent: () => import('./features/habits/habits').then((m) => m.Habits),
      },
      {
        path: 'health',
        title: page('Health'),
        loadComponent: () => import('./features/health/health').then((m) => m.Health),
      },
      {
        path: 'meals',
        title: page('Meals'),
        loadComponent: () => import('./features/meals/meals').then((m) => m.Meals),
      },
      {
        path: 'meals/ideas',
        title: page('Food ideas'),
        loadComponent: () => import('./features/meals/ideas').then((m) => m.Ideas),
      },
      {
        path: 'meals/day',
        title: page('My day'),
        loadComponent: () => import('./features/meals/my-day').then((m) => m.MyDay),
      },
      {
        path: 'home',
        title: page('Home'),
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'people',
        title: page('People'),
        loadComponent: () => import('./features/people/people').then((m) => m.People),
      },
      {
        path: 'journal',
        title: page('Journal'),
        loadComponent: () => import('./features/journal/journal').then((m) => m.Journal),
      },
      {
        path: 'notes',
        title: page('Notes'),
        loadComponent: () => import('./features/notes/notes').then((m) => m.Notes),
      },
      {
        path: 'library',
        title: page('Library'),
        loadComponent: () => import('./features/library/library').then((m) => m.Library),
      },
      {
        path: 'money',
        title: page('Money'),
        loadComponent: () => import('./features/money/money').then((m) => m.Money),
      },
      {
        path: 'money/own',
        title: page('What I own'),
        loadComponent: () => import('./features/money/own').then((m) => m.Own),
      },
      {
        path: 'money/buckets',
        title: page('Four Buckets'),
        loadComponent: () => import('./features/money/buckets').then((m) => m.Buckets),
      },
      {
        path: 'money/sip',
        title: page('SIP calculator'),
        loadComponent: () => import('./features/money/sip').then((m) => m.Sip),
      },
      {
        path: 'goals',
        title: page('Goals'),
        loadComponent: () => import('./features/goals/goals').then((m) => m.Goals),
      },
      {
        path: 'setup',
        title: page('Set up your plan'),
        loadComponent: () => import('./features/setup/setup').then((m) => m.Setup),
      },
      {
        path: 'settings',
        title: page('Settings'),
        loadComponent: () => import('./features/settings/settings').then((m) => m.Settings),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
