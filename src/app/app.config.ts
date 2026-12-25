import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { AccountRepository } from './data/account-repository';
import { OwnRepository } from './data/repositories';
import { SupabaseAccountRepository } from './data/supabase/supabase-account-repository';
import { SupabaseRepository } from './data/supabase/supabase-repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: OwnRepository, useExisting: SupabaseRepository },
    { provide: AccountRepository, useClass: SupabaseAccountRepository },
  ],
};
