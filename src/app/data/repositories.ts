import { IsoDate } from '../core/dates/dates';
import { PlannerData } from './models';

/** Where the planner's data comes from, and where changes go. */
export abstract class PlannerRepository {
  abstract load(today: IsoDate): Promise<PlannerData>;
  /** Saves only what differs. Calling it again after a failure is safe. */
  abstract save(before: PlannerData, after: PlannerData): Promise<void>;
}

/** The signed-in person's own data. */
export abstract class OwnRepository extends PlannerRepository {
  /** Remembers that the app was opened today: a person and a date, nothing else. */
  abstract recordVisit(today: IsoDate): Promise<void>;
  /** Deletes the account and everything in it. */
  abstract deleteAccount(): Promise<void>;
}
