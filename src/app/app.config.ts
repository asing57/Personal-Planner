import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { AccountRepository } from './data/account-repository';
import { PlannerRepository } from './data/repositories';
import { SampleRepository } from './data/sample/sample-repository';
import { SupabaseAccountRepository } from './data/supabase/supabase-account-repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: PlannerRepository, useClass: SampleRepository },
    { provide: AccountRepository, useClass: SupabaseAccountRepository },
  ],
};
