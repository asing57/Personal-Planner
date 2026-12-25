import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { AccountRepository } from './data/account-repository';
import { OwnRepository } from './data/repositories';
import { SupabaseAccountRepository } from './data/supabase/supabase-account-repository';
import { SupabaseRepository } from './data/supabase/supabase-repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    // Keeps the app itself on the device, so it opens without a connection.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:10000',
    }),
    { provide: OwnRepository, useExisting: SupabaseRepository },
    { provide: AccountRepository, useClass: SupabaseAccountRepository },
  ],
};
