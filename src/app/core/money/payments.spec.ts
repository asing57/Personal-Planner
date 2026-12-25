import { cycleFor, nextDue } from './cycle';
import { rupees } from './money';
import { MonthlyBill, PaidRecord, paymentsDue } from './payments';
import { safeToSpend } from './safe-to-spend';

const cycle = cycleFor('2026-12-25', 1);
const bills: MonthlyBill[] = [
  { id: 'rent', amount: rupees(20_000), dueDay: 5 },
  { id: 'emi', amount: rupees(15_000), dueDay: 10 },
  { id: 'sip', amount: rupees(5_000), dueDay: 7 },
];
const safe = (list: MonthlyBill[], paid: PaidRecord[] = []) =>
  safeToSpend({
    takeHome: rupees(80_000),
    fixedPayments: paymentsDue(list, paid, cycle),
    plannedSavings: rupees(10_000),
    expenses: [rupees(6_500)],
  }).amount;

describe('payments due', () => {
  it('B: marking rent paid does not subtract it twice', () => {
    const paid = [{ billId: 'rent', dueDate: '2026-12-05' }];
    expect(paymentsDue(bills, paid, cycle)[0].paid).toBe(true);
    expect(safe(bills)).toBe(rupees(23_500));
    expect(safe(bills, paid)).toBe(rupees(23_500));
  });
  it('C: subtracts only the card spending that was not logged, and only for that payment', () => {
    const card: MonthlyBill = {
      id: 'card',
      amount: rupees(12_000),
      dueDay: 28,
      alreadyLogged: { dueDate: '2026-12-28', amount: rupees(9_000) },
    };
    expect(safe([...bills, card])).toBe(rupees(20_500));
    const [next] = paymentsDue([card], [], cycleFor('2027-01-05', 1));
    expect(next.remainder).toBe(rupees(12_000));
  });
  it('does not make a new bill due before it starts', () => {
    const rent = { ...bills[0], firstDue: '2027-01-05' };
    expect(paymentsDue([rent], [], cycle)).toEqual([]);
    expect(paymentsDue([rent], [], cycleFor('2027-01-05', 1))).toHaveLength(1);
  });
  it('knows the next due date, including short months', () => {
    expect(nextDue(5, '2026-12-25')).toBe('2027-01-05');
    expect(nextDue(25, '2026-12-25')).toBe('2026-12-25');
    expect(nextDue(31, '2027-02-10')).toBe('2027-02-28');
  });
});
