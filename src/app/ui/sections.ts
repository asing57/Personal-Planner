import {
  LucideCalendarDays, LucideHeartPulse, LucideHouse, LucideIconInput, LucideLibraryBig,
  LucideNotebookPen, LucideRepeat, LucideStickyNote, LucideSun, LucideTarget, LucideUsers,
  LucideUtensils, LucideWallet,
} from '@lucide/angular'; // prettier-ignore

export interface Section {
  path: string;
  name: string;
  /** What is inside, in a few words. */
  about: string;
  icon: LucideIconInput;
  hue: number;
}

/** Every part of the planner, in the order it is listed everywhere. */
export const SECTIONS: readonly Section[] = [
  { path: 'today', name: 'Today', about: 'Your day at a glance', icon: LucideSun.icon, hue: 82 },
  { path: 'week', name: 'Week', about: 'Events and tasks', icon: LucideCalendarDays.icon, hue: 262 },
  { path: 'habits', name: 'Habits', about: 'Small things, daily', icon: LucideRepeat.icon, hue: 158 },
  { path: 'health', name: 'Health', about: 'Sleep, water, movement', icon: LucideHeartPulse.icon, hue: 8 },
  { path: 'meals', name: 'Meals', about: 'Menu and shopping', icon: LucideUtensils.icon, hue: 38 },
  { path: 'home', name: 'Home', about: 'Chores and renewals', icon: LucideHouse.icon, hue: 195 },
  { path: 'people', name: 'People', about: 'Birthdays and calls', icon: LucideUsers.icon, hue: 338 },
  { path: 'journal', name: 'Journal', about: 'A line and a mood', icon: LucideNotebookPen.icon, hue: 300 },
  { path: 'notes', name: 'Notes', about: 'Anything worth keeping', icon: LucideStickyNote.icon, hue: 95 },
  { path: 'library', name: 'Library', about: 'Reading and watching', icon: LucideLibraryBig.icon, hue: 232 },
  { path: 'goals', name: 'Goals', about: 'Bigger things, in steps', icon: LucideTarget.icon, hue: 20 },
  { path: 'money', name: 'Money', about: 'Bills, spending, savings', icon: LucideWallet.icon, hue: 145 },
]; // prettier-ignore

export const sectionAt = (path: string): Section => SECTIONS.find((item) => item.path === path)!;
