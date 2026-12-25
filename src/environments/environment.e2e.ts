import type { Environment } from './environment.model';

/** Browser tests answer these requests themselves, so nothing leaves the laptop. */
export const environment: Environment = {
  supabaseUrl: 'http://localhost:4399',
  supabaseKey: 'sb_publishable_browser_tests',
  testSignIn: true,
  paidPlanEnabled: true,
  offers: ['lifetime', 'year'],
};
