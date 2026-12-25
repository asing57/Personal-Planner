import { Paise } from '../money/money';

export type OfferId = 'lifetime' | 'year';

/** Shown in the app. The price that is charged is set again by the server, never taken from here. */
export const OFFERS: Record<OfferId, { name: string; price: Paise; about: string }> = {
  lifetime: { name: 'Lifetime', price: 29_900, about: 'Pay once and keep it.' },
  year: {
    name: '12 months',
    price: 49_900,
    about: 'Ends by itself after 12 months. It never renews on its own.',
  },
};

export interface Purchase {
  offer: OfferId;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  paidAt: string | null;
  expiresAt: string | null;
}

/** The purchase that counts right now, or null. Lifetime wins over a dated one. */
export function activePurchase(purchases: readonly Purchase[], now: Date): Purchase | null {
  const open = purchases.filter(
    ({ status, expiresAt }) => status === 'paid' && (!expiresAt || new Date(expiresAt) > now),
  );
  return (
    open.find(({ expiresAt }) => !expiresAt) ??
    open.sort((a, b) => b.expiresAt!.localeCompare(a.expiresAt!))[0] ??
    null
  );
}
