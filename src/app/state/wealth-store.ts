import { computed, inject, Injectable } from '@angular/core';
import { bucketFunds, BucketPlan } from '../core/money/buckets';
import {
  afterMove, BucketNumber, byType, Holding, maturing, Move, totalsOf, valueOf, yearlyReturn,
} from '../core/money/holdings'; // prettier-ignore
import { Paise } from '../core/money/money';
import { LifeData } from '../data/life';
import { PlannerStore } from './planner-store';

/** The database keeps the same limits. */
export const MAX_HOLDINGS = 200;
const MAX_MOVES = 2000;
/** How early a deposit that ends is mentioned. */
const SOON_DAYS = 30;

/** What a person owns, and their four buckets. Saved by PlannerStore with everything else. */
@Injectable({ providedIn: 'root' })
export class WealthStore {
  private readonly planner = inject(PlannerStore);
  private readonly data = this.planner.life;

  readonly all = computed(() => this.data().holdings);
  readonly open = computed(() => this.all().filter((item) => !item.closed));
  readonly closed = computed(() => this.all().filter((item) => item.closed));
  readonly totals = computed(() => totalsOf(this.open()));
  readonly groups = computed(() => byType(this.open()));
  readonly soon = computed(() => maturing(this.open(), this.planner.today(), SOON_DAYS));
  /** Newest first. */
  readonly moves = computed(() =>
    [...this.data().moves].sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly plan = computed<BucketPlan | null>(() => this.data().buckets[0] ?? null);
  readonly funds = computed(() => bucketFunds(this.open()));

  /** Money that can be reached quickly. */
  readonly ready = computed(() =>
    valueOf(this.open().filter(({ type }) => type === 'Cash' || type === 'Fixed deposit')),
  );

  /** Only when every holding has its purchases noted, because a part would mislead. */
  readonly yearly = computed(() => {
    const open = this.open();
    const moves = this.data().moves;
    const noted = (id: string) =>
      moves.some((move) => move.holdingId === id && move.kind === 'Put in');
    if (!open.length || !open.every(({ id }) => noted(id))) return null;
    const ids = new Set(open.map(({ id }) => id));
    const own = moves.filter(({ holdingId }) => ids.has(holdingId));
    return yearlyReturn(own, valueOf(open), this.planner.today());
  });

  find(id: string | null): Holding | undefined {
    return this.all().find((item) => item.id === id);
  }

  forGoal(goalId: string): Paise {
    return valueOf(this.open().filter((item) => item.goalId === goalId));
  }

  yearlyOf(id: string): number | null {
    const own = this.data().moves.filter(({ holdingId }) => holdingId === id);
    return yearlyReturn(own, this.find(id)?.value ?? 0, this.planner.today());
  }

  save(holding: Holding): boolean {
    const exists = this.all().some(({ id }) => id === holding.id);
    if (!exists && this.all().length >= MAX_HOLDINGS) return false;
    return this.edit(
      (data) => ({
        ...data,
        holdings: exists
          ? data.holdings.map((item) => (item.id === holding.id ? holding : item))
          : [...data.holdings, holding],
      }),
      exists ? 'Changes saved' : 'Added to what you own',
    );
  }

  /** Takes its history along, and undo brings both back. */
  remove(id: string): void {
    const { holdings, moves } = this.data();
    const index = holdings.findIndex((item) => item.id === id);
    if (index < 0) return;
    const own = moves.filter(({ holdingId }) => holdingId === id);
    this.edit(
      (data) => ({
        ...data,
        holdings: data.holdings.filter((item) => item.id !== id),
        moves: data.moves.filter(({ holdingId }) => holdingId !== id),
      }),
      `Removed “${holdings[index].name}”`,
      () =>
        this.edit((data) => {
          const restored = [...data.holdings];
          restored.splice(index, 0, holdings[index]);
          return { ...data, holdings: restored, moves: [...data.moves, ...own] };
        }),
    );
  }

  /** A holding serves a goal or a bucket, so choosing a bucket ends the link to a goal. */
  putInBucket(id: string, bucket: BucketNumber | null): void {
    this.edit((data) => ({
      ...data,
      holdings: data.holdings.map((item) =>
        item.id === id ? { ...item, bucket, goalId: bucket ? null : item.goalId } : item,
      ),
    }));
  }

  addMove(move: Move, changeValue: boolean): boolean {
    if (this.data().moves.length >= MAX_MOVES) return false;
    const before = this.find(move.holdingId);
    if (!before) return false;
    const asOf = this.planner.today();
    return this.edit(
      (data) => ({
        ...data,
        moves: [...data.moves, move],
        holdings: changeValue
          ? data.holdings.map((item) =>
              item.id === before.id
                ? { ...item, value: afterMove(item.value, move.kind, move.amount), asOf }
                : item,
            )
          : data.holdings,
      }),
      'Noted',
      () =>
        this.edit((data) => ({
          ...data,
          moves: data.moves.filter(({ id }) => id !== move.id),
          holdings: data.holdings.map((item) =>
            changeValue && item.id === before.id
              ? { ...item, value: before.value, asOf: before.asOf }
              : item,
          ),
        })),
    );
  }

  removeMove(move: Move): void {
    this.edit(
      (data) => ({ ...data, moves: data.moves.filter(({ id }) => id !== move.id) }),
      'Entry removed. The value of the holding stays as it is',
      () => this.edit((data) => ({ ...data, moves: [...data.moves, move] })),
    );
  }

  savePlan(plan: BucketPlan): boolean {
    return this.edit((data) => ({ ...data, buckets: [plan] }), 'Plan saved');
  }

  private edit(change: (data: LifeData) => LifeData, message?: string, undo?: () => void): boolean {
    return this.planner.changeLife(change, message, undo);
  }
}
