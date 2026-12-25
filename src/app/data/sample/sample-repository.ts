import { Injectable } from '@angular/core';
import { IsoDate } from '../../core/dates/dates';
import { emptyData, PlannerData } from '../models';
import { PlannerRepository } from '../repositories';
import { sampleData } from './sample-data';

/** Add ?state=loading, error, empty or offline to the address to preview those states. */
export const previewState = (): string | null => new URLSearchParams(location.search).get('state');

/** Made-up data that lives in memory and disappears on reload. */
@Injectable({ providedIn: 'root' })
export class SampleRepository extends PlannerRepository {
  private readonly preview = previewState();

  override async load(today: IsoDate): Promise<PlannerData> {
    if (this.preview === 'loading') return new Promise(() => undefined);
    if (this.preview === 'error') throw new Error('Preview of the error state');
    return this.preview === 'empty' ? emptyData() : sampleData(today);
  }

  override async save(): Promise<void> {
    // Nothing to keep.
  }
}
