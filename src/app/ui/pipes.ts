import { inject, Pipe, PipeTransform } from '@angular/core';
import { DateStyle, formatDate, formatTime, IsoDate, relativeDate } from '../core/dates/dates';
import { formatPaise, Paise } from '../core/money/money';
import { PlannerStore } from '../state/planner-store';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform = (amount: Paise): string => formatPaise(amount);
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
