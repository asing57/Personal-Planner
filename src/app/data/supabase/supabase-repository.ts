import { Injectable } from '@angular/core';
import { IsoDate } from '../../core/dates/dates';
import { PlannerData } from '../models';
import { OwnRepository } from '../repositories';
import { check, supabase } from './client';
import { profileRow, readRows, Row, stepsBetween, TABLES } from './tables';

/** Supabase returns at most 1,000 rows at a time. */
const PAGE = 1000;
/** Keeps the address of a delete request short. */
const DELETE_AT_ONCE = 100;

@Injectable({ providedIn: 'root' })
export class SupabaseRepository extends OwnRepository {
  override async load(): Promise<PlannerData> {
    const db = await supabase();
    const all = async (table: string): Promise<Row[]> => {
      const rows: Row[] = [];
      for (;;) {
        const page = check(
          await db
            .from(table)
            .select('*')
            .order('created_at')
            .order('id')
            .range(rows.length, rows.length + PAGE - 1),
        ) as Row[];
        rows.push(...page);
        if (page.length < PAGE) return rows;
      }
    };
    const [profile, ...lists] = await Promise.all([
      db.from('profiles').select('name, salary_day, take_home, planned_savings').maybeSingle(),
      ...TABLES.map((table) => all(table.name)),
    ]);
    return readRows(
      check(profile) as Row | null,
      Object.fromEntries(TABLES.map((table, index) => [table.name, lists[index]])),
    );
  }

  override async save(before: PlannerData, after: PlannerData): Promise<void> {
    const db = await supabase();
    const profile = profileRow(after);
    if (JSON.stringify(profile) !== JSON.stringify(profileRow(before))) {
      // The database limits this to the person's own row. The filter is required by Supabase.
      check(await db.from('profiles').update(profile).not('user_id', 'is', null));
    }
    for (const step of stepsBetween(before, after)) {
      if (step.action === 'put') {
        for (let at = 0; at < step.rows.length; at += PAGE / 2)
          check(
            await db
              .from(step.table)
              .upsert(step.rows.slice(at, at + PAGE / 2), { onConflict: step.key.join() }),
          );
        continue;
      }
      const columns = Object.keys(step.rows[0]);
      if (columns.length === 1) {
        const values = step.rows.map((row) => row[columns[0]]);
        for (let at = 0; at < values.length; at += DELETE_AT_ONCE)
          check(
            await db
              .from(step.table)
              .delete()
              .in(columns[0], values.slice(at, at + DELETE_AT_ONCE)),
          );
      } else {
        for (const row of step.rows) check(await db.from(step.table).delete().match(row));
      }
    }
  }

  override async recordVisit(today: IsoDate): Promise<void> {
    const db = await supabase();
    check(
      await db
        .from('activity_days')
        .upsert({ day: today }, { onConflict: 'user_id,day', ignoreDuplicates: true }),
    );
  }

  override async deleteAccount(): Promise<void> {
    const db = await supabase();
    check(await db.functions.invoke('delete-account', { body: { confirm: 'delete' } }));
  }
}
