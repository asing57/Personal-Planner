import type { Environment } from './environment.model';

/** The test project. */
export const environment: Environment = {
  supabaseUrl: '',
  supabaseKey: '',
  testSignIn: true,
  paidPlanEnabled: false,
  offers: ['lifetime', 'year'],
};
