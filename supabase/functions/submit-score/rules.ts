// Shared limits and checks for the leaderboard (BUILD_25). The client keeps the same numbers in config.js (leaderboard block): keep the two in step.

export const NAME_MIN = 3;
export const NAME_MAX = 12;
export const NAME_PATTERN = /^[A-Za-z0-9 _-]+$/;
export const SUBMIT_COOLDOWN_S = 10; // one submit per player per this many seconds
export const RENAME_COOLDOWN_S = 60; // one name change per player per this many seconds (BUILD_29 B4)

// A basic rude-name filter. Names are compared lower-case, with spaces and - _ removed and common symbol swaps undone.
export const BLOCKLIST = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler',
  'porn', 'penis', 'vagina', 'wank', 'twat', 'jizz', 'boob', 'dildo', 'kkk', 'incest', 'molest',
];
const SWAPS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b' };
export function normaliseName(name: string, one = 'i'): string {
  return name.toLowerCase().replace(/[\s_-]+/g, '').replace(/[0134578]/g, (c) => (c === '1' ? one : SWAPS[c] ?? c));
}
export function isRude(name: string): boolean {
  const n = normaliseName(name);
  const alt = normaliseName(name, 'l'); // a 1 can stand for an i or an l
  return BLOCKLIST.some((w) => n.includes(w) || alt.includes(w));
}
export function nameProblem(name: unknown): 'bad_name' | 'rude' | null {
  if (typeof name !== 'string') return 'bad_name';
  const t = name.trim();
  if (t.length < NAME_MIN || t.length > NAME_MAX || !NAME_PATTERN.test(t) || /\s{2,}/.test(t)) return 'bad_name';
  return isRude(t) ? 'rude' : null;
}
