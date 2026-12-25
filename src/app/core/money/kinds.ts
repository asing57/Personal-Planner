export const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Health', 'Fun', 'Home', 'Other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const BILL_KINDS = ['Rent', 'EMI', 'SIP', 'Card bill', 'Bill'] as const;
export type BillKind = (typeof BILL_KINDS)[number];

const CATEGORY_WORDS: Partial<Record<Category, RegExp>> = {
  Food: /\b(lunch|dinner|breakfast|brunch|snacks?|coffee|tea|chai|food|grocer(y|ies)|milk|vegetables|veggies|fruits?|restaurant|cafe|swiggy|zomato|pizza|biryani|dosa|thali|tiffin|juice|sweets|cake)\b/i,
  Travel:
    /\b(auto|cab|taxi|uber|ola|rapido|metro|bus|train|flight|petrol|diesel|fuel|parking|toll|fastag)\b/i,
  Shopping: /\b(clothes|shoes|shirts?|jeans|dress|kurta|saree|gifts?|amazon|flipkart|myntra)\b/i,
  Health: /\b(medicines?|doctor|pharmacy|chemist|hospital|clinic|dentist|gym)\b/i,
  Fun: /\b(movies?|cinema|concert|party|games?|netflix|hotstar|spotify)\b/i,
  Home: /\b(electricity|water bill|gas|wifi|internet|broadband|maid|cook|plumber|electrician|repairs?|furniture|laundry)\b/i,
};

/** The category whose word comes first in the text, or Other. */
export function guessCategory(text: string): Category {
  let best: Category = 'Other';
  let bestAt = Infinity;
  for (const category of CATEGORIES) {
    const at = CATEGORY_WORDS[category]?.exec(text)?.index ?? Infinity;
    if (at < bestAt) [best, bestAt] = [category, at];
  }
  return best;
}

export function guessBillKind(text: string): BillKind {
  if (/\b(credit card|card bill)\b/i.test(text)) return 'Card bill';
  if (/\b(emi|loan)\b/i.test(text)) return 'EMI';
  if (/\b(sip|mutual fund)\b/i.test(text)) return 'SIP';
  return /\brent\b/i.test(text) ? 'Rent' : 'Bill';
}
