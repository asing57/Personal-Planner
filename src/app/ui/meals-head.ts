import { Component, input } from '@angular/core';
import { PageHead } from './page-head';
import { PartTabs } from './part-tabs';

/** The top of every Meals screen. */
@Component({
  selector: 'app-meals-head',
  imports: [PageHead, PartTabs],
  host: { class: 'block' },
  template: `
    <app-page-head path="meals" [line]="line()" class="[&>div]:!pb-5"><ng-content /></app-page-head>
    <app-part-tabs of="Meals" [tabs]="tabs" />
  `,
})
export class MealsHead {
  readonly line = input('');
  protected readonly tabs = [
    { path: '/meals', name: 'Menu' },
    { path: '/meals/ideas', name: 'Food ideas' },
    { path: '/meals/day', name: 'My day' },
  ];
}
