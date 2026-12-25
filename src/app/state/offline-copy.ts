import { PlannerData } from '../data/models';

/** The last plan that was loaded or saved, kept in this browser so it can be read offline. */
const KEY = 'payday-plan';

export function writeCopy(owner: string, data: PlannerData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ owner, data }));
  } catch {
    // The browser has no room. The app still works while connected.
    localStorage.removeItem(KEY);
  }
}

export function readCopy(owner: string): PlannerData | null {
  try {
    const copy = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return copy?.owner === owner ? (copy.data as PlannerData) : null;
  } catch {
    return null;
  }
}

/** Signing out leaves nothing behind on a shared device. */
export const clearCopy = (): void => localStorage.removeItem(KEY);
