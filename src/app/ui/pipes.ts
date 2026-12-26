import { inject, Pipe, PipeTransform } from '@angular/core';
import { DateStyle, formatDate, formatTime, IsoDate, relativeDate } from '../core/dates/dates';
import { formatPaise, formatShort, Paise } from '../core/money/money';
import { Appearance } from '../state/appearance';
import { PlannerStore } from '../state/planner-store';

/** Impure because amounts can be hidden and shown again while they stay the same. */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly appearance = inject(Appearance);
  transform = (amount: Paise, style: 'full' | 'short' = 'full'): string => {
    if (this.appearance.private()) return '₹ •••';
    return style === 'short' ? formatShort(amount) : formatPaise(amount);
  };
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform = (date: IsoDate, style: DateStyle = 'short'): string => formatDate(date, style);
}

@Pipe({ name: 'time' })
export class TimePipe implements PipeTransform {
  transform = (minutes: number): string => formatTime(minutes);
}

/** Impure because "Today" changes at midnight while the date itself does not. */
@Pipe({ name: 'relative', pure: false })
export class RelativePipe implements PipeTransform {
  private readonly store = inject(PlannerStore);
  transform = (date: IsoDate): string => relativeDate(date, this.store.today());
}
