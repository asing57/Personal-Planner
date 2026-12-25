import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Appearance } from './state/appearance';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {
  constructor() {
    inject(Appearance); // Applies the chosen light or dark mode from the first moment.
    // Happens when an old copy of the app lost some of its files. A reload fetches the new one.
    inject(SwUpdate).unrecoverable.subscribe(() => location.reload());
  }
}
