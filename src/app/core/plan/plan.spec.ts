import { activePurchase, Purchase } from './plan';

const now = new Date('2026-12-25T10:00:00+05:30');
const purchase = (change: Partial<Purchase>): Purchase => ({
  offer: 'year',
  status: 'paid',
  paidAt: '2026-12-01T00:00:00Z',
  expiresAt: '2027-12-01T00:00:00Z',
  ...change,
});

describe('activePurchase', () => {
  it('ignores orders that were never paid, were refunded, or are over', () =>
    expect(
      activePurchase(
        [
          purchase({ status: 'created' }),
          purchase({ status: 'refunded' }),
          purchase({ expiresAt: '2026-12-24T00:00:00Z' }),
        ],
        now,
      ),
    ).toBeNull());
  it('prefers lifetime, then the one that lasts longest', () => {
    const life = purchase({ offer: 'lifetime', expiresAt: null });
    const later = purchase({ expiresAt: '2028-01-01T00:00:00Z' });
    expect(activePurchase([purchase({}), later, life], now)).toBe(life);
    expect(activePurchase([purchase({}), later], now)).toBe(later);
  });
});
