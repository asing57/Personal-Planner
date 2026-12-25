/** The picture and colour of a habit. */
export type HabitIcon =
  | 'water' | 'gym' | 'book' | 'walk' | 'sleep' | 'calm' | 'call' | 'music' | 'food' | 'write'
  | 'learn' | 'home' | 'money' | 'care' | 'plant' | 'star'; // prettier-ignore

/** Eight kite papers, far enough apart to tell from each other. */
export const HUES = [232, 38, 158, 300, 82, 262, 8, 195] as const;

const WORDS: [RegExp, HabitIcon, number][] = [
  [/water|drink|hydrat/, 'water', 232],
  [/gym|workout|exercise|strength|push.?up|yoga|stretch|cricket|badminton/, 'gym', 38],
  [/read|book|pages/, 'book', 82],
  [/walk|steps|run|jog|cycle/, 'walk', 158],
  [/sleep|bed|wake/, 'sleep', 262],
  [/meditat|breath|pray|calm|screen/, 'calm', 195],
  [/call|family|mom|dad|parents|friend/, 'call', 8],
  [/guitar|music|sing|piano|practi[sc]e/, 'music', 300],
  [/eat|cook|fruit|sugar|breakfast|meal|coffee/, 'food', 38],
  [/journal|write|diary/, 'write', 300],
  [/learn|study|course|language|code/, 'learn', 262],
  [/clean|tidy|dishes|laundry/, 'home', 195],
  [/spend|save|money/, 'money', 158],
  [/skin|teeth|floss|medicine|vitamin/, 'care', 8],
  [/plant|garden/, 'plant', 158],
];

/** Guessed from the name, so a habit looks right without any extra questions. */
export function habitLook(name: string, index = 0): { icon: HabitIcon; hue: number } {
  const match = WORDS.find(([words]) => words.test(name.toLowerCase()));
  return match
    ? { icon: match[1], hue: match[2] }
    : { icon: 'star', hue: HUES[index % HUES.length] };
}
