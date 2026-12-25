import { IsoDate } from '../core/dates/dates';
import { PlannerData } from './models';

/** Where the planner's data comes from. Phase 3 adds a Supabase version; screens do not change. */
export abstract class PlannerRepository {
  abstract load(today: IsoDate): Promise<PlannerData>;
}
