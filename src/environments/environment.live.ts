import type { Environment } from './environment.model';

/** The online version for friends. It uses the test project, without the test-account form. */
export const environment: Environment = {
  supabaseUrl: 'https://ubvruecdoyercnfvyrro.supabase.co',
  supabaseKey: 'sb_publishable_opZXEoQTN5ld6EaBwGNyKg_r6O5s_4K',
  testSignIn: false,
  hostBadge: true,
  paidPlanEnabled: false,
  offers: ['lifetime', 'year'],
};
