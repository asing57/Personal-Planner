import { IsoDate } from '../core/dates/dates';
import { FoodChoices } from '../core/food/food';
import { DayPlan, Slot, SLOTS } from '../core/life/day-plan';
import { BucketPlan } from '../core/money/buckets';
import { Holding, Move } from '../core/money/holdings';

export const MEAL_SLOTS = SLOTS;
export type MealSlot = Slot;
export const AISLES = ['Vegetables and fruit', 'Dairy', 'Kitchen', 'Household', 'Other'] as const;
export const SHELF_KINDS = ['Book', 'Show', 'Film', 'Course', 'Podcast'] as const;
export const SHELF_PLACES = ['Now', 'Next', 'Finished'] as const;

/** A number for one thing on one day: glasses, steps, minutes of sleep, pages. */
export interface Amount {
  key: string;
  date: IsoDate;
  value: number;
}
export interface Workout {
  id: string;
  title: string;
  date: IsoDate;
  minutes: number;
}
export interface Meal {
  date: IsoDate;
  slot: MealSlot;
  text: string;
}
export interface ShoppingItem {
  id: string;
  title: string;
  aisle: string;
  done: boolean;
}
export interface Chore {
  id: string;
  title: string;
  /** Days between two times. */
  every: number;
  last: IsoDate | null;
}
export interface Renewal {
  id: string;
  title: string;
  date: IsoDate;
}
export interface Person {
  id: string;
  name: string;
  relation: string;
  /** MM-DD, or empty. */
  birthday: string;
  /** Days between two chats, or 0 for no reminder. */
  every: number;
  last: IsoDate | null;
}
export interface Note {
  id: string;
  title: string;
  text: string;
  hue: number;
  pinned: boolean;
}
export interface ShelfItem {
  id: string;
  title: string;
  by: string;
  kind: string;
  place: string;
  at: number;
  total: number;
  hue: number;
}

export interface LifeData {
  amounts: Amount[];
  workouts: Workout[];
  meals: Meal[];
  shopping: ShoppingItem[];
  chores: Chore[];
  renewals: Renewal[];
  people: Person[];
  notes: Note[];
  shelf: ShelfItem[];
  holdings: Holding[];
  moves: Move[];
  /** One plan, or none yet. */
  buckets: BucketPlan[];
  /** The usual day: one, or none yet. */
  routine: DayPlan[];
  /** What the person eats and leaves out: one, or none yet. */
  food: FoodChoices[];
}

export const emptyLife = (): LifeData => ({
  amounts: [],
  workouts: [],
  meals: [],
  shopping: [],
  chores: [],
  renewals: [],
  people: [],
  notes: [],
  shelf: [],
  holdings: [],
  moves: [],
  buckets: [],
  routine: [],
  food: [],
});
