import { weekday } from '../dates/dates';
import { rupees } from '../money/money';
import { describeDraft, Draft, draftProblem, DraftKind } from './draft';
import { newEntry, readLines, retype, switchKind } from './entry';
import { readLine } from './read-line';

const TODAY = '2026-12-25'; // Friday
const read = (line: string, as?: DraftKind) => readLine(line, TODAY, as);

/** Checks the understood fields, and that a clear line has no doubt while a doubtful one is a task. */
function expectDraft(line: string, expected: Partial<Draft>, doubt = false): void {
  const { draft, doubt: reason } = read(line);
  expect(draft, line).toMatchObject(expected);
  expect(!!reason, `${line}: ${reason}`).toBe(doubt);
  if (doubt) expect(draft.kind, line).toBe('task');
}

describe('quick add, the five examples in the spec', () => {
  it('Dentist Tue 4pm', () => {
    expectDraft('Dentist Tue 4pm', {
      kind: 'event',
      title: 'Dentist',
      date: '2026-12-29',
      start: 16 * 60,
    });
  });
  it('Gym tomorrow 7am 45 min', () => {
    expectDraft('Gym tomorrow 7am 45 min', {
      kind: 'event',
      title: 'Gym',
      date: '2026-12-26',
      start: 7 * 60,
      minutes: 45,
    });
  });
  it('Spent 450 lunch', () => {
    expectDraft('Spent 450 lunch', {
      kind: 'expense',
      title: 'Lunch',
      amount: rupees(450),
      category: 'Food',
      date: TODAY,
    });
  });
  it('Rent 18000 on 5th every month', () => {
    const line = 'Rent 18000 on 5th every month';
    expectDraft(line, {
      kind: 'bill',
      title: 'Rent',
      billKind: 'Rent',
      amount: rupees(18_000),
      dueDay: 5,
    });
    expect(describeDraft(read(line).draft, TODAY)).toBe(
      'Monthly bill, ₹18,000, first due 5 Jan 2027',
    );
  });
  it('Call mom', () => {
    expectDraft('Call mom', { kind: 'task', title: 'Call mom', date: TODAY });
  });
});

describe('days', () => {
  const task = (line: string, title: string, date: string) =>
    expectDraft(line, { kind: 'task', title, date });

  it('reads common ways of writing a day', () => {
    task('Submit report by Monday', 'Submit report', '2026-12-28');
    task('Pay fees day after tomorrow', 'Pay fees', '2026-12-27');
    task('Call bank in 3 days', 'Call bank', '2026-12-28');
    task('Renew passport 14 Jan', 'Renew passport', '2027-01-14');
    task('Renew passport January 14th, 2028', 'Renew passport', '2028-01-14');
    task('File papers on 31/12', 'File papers', '2026-12-31');
    task('File papers 02/01/2027', 'File papers', '2027-01-02');
    task('Water the plants on the 27th', 'Water the plants', '2026-12-27');
    task('Clean desk next week', 'Clean desk', '2026-12-28');
    task('Meet Ravi Tue 5 Jan', 'Meet Ravi', '2027-01-05');
  });
  it('treats the same weekday as next week, unless it says this', () => {
    task('Laundry Friday', 'Laundry', '2027-01-01');
    task('Laundry this Friday', 'Laundry', TODAY);
    task('Laundry next Tuesday', 'Laundry', '2026-12-29');
  });
  it('finds the next occurrence of every weekday', () => {
    ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].forEach(
      (name, index) => {
        const { date } = read(`Walk ${name}`).draft;
        expect(weekday(date)).toBe(index);
        expect(date > TODAY && date <= '2027-01-01').toBe(true);
      },
    );
  });
  it('leaves words that only look like days alone', () => {
    for (const line of [
      'Buy sun cream',
      "Read Tuesday's notes",
      'Fix the 5th floor light',
      'Buy 1/2 kg paneer',
      'Ask about 24/7 support',
      'Check in',
      'Thank Marcus',
    ])
      task(line, line, TODAY);
  });
  it('keeps the full text as a task when the day is not clear', () => {
    for (const line of [
      'Party 31 Feb',
      'Finish slides before Tuesday',
      'Trip 29 Dec to 2 Jan',
      'Trip 29-31 Dec',
      'Badminton Mon or Wed',
      'Gym every Monday 7am',
      'Tomorrow',
    ])
      expectDraft(line, { title: line }, true);
  });
});

describe('times', () => {
  const event = (line: string, title: string, start: number, minutes = 60) =>
    expectDraft(line, { kind: 'event', title, start, minutes });

  it('reads times, ranges and lengths', () => {
    event('Call boss at 4:30 pm', 'Call boss', 990);
    event('Call boss 4.30 p.m.', 'Call boss', 990);
    event('Standup 09:15', 'Standup', 555);
    event('Review 16:00', 'Review', 960);
    event('Lunch with Priya at noon', 'Lunch with Priya', 720);
    event('Cricket 12am', 'Cricket', 0);
    event('Workshop 4-5:30pm', 'Workshop', 960, 90);
    event('Workshop 11 to 1pm', 'Workshop', 660, 120);
    event('Workshop from 14:00-15:15', 'Workshop', 840, 75);
    event('Study 8pm for 1.5 hours', 'Study', 1200, 90);
    event('Study 8pm 1h30m', 'Study', 1200, 90);
    event('Study 8pm half an hour', 'Study', 1200, 30);
  });
  it('asks when a time could be morning or evening', () => {
    expectDraft('Dentist Tue at 4', { title: 'Dentist Tue at 4', date: '2026-12-29' }, true);
    expectDraft('Dentist Tue 4:30', { start: 990 }, true);
    expectDraft('Dentist 4pm or 6pm', {}, true);
  });
  it('does not invent an event from a length alone', () => {
    expectDraft('Walk 45 min', { kind: 'task', title: 'Walk 45 min' });
  });
});

describe('expenses', () => {
  const expense = (line: string, title: string, amount: number, date = TODAY) =>
    expectDraft(line, { kind: 'expense', title, amount: rupees(amount), date });

  it('reads amounts the way people write them', () => {
    expense('Spent ₹1,250 on shoes', 'Shoes', 1_250);
    expense('Bought groceries Rs. 1840.50', 'Groceries', 1840.5);
    expense('Paid 450/- for auto', 'Auto', 450);
    expense('Lunch spent 450 rs', 'Lunch', 450);
    expense('I spent 2.5k on clothes', 'Clothes', 2_500);
    expense('Spent 1,25,000 on furniture', 'Furniture', 125_000);
    expense('Paid 1.5 lakh for car repairs', 'Car repairs', 150_000);
    expense('Spent 450', 'Expense', 450);
  });
  it('tells counts and quantities from money', () => {
    expense('Spent 450 on 2 coffees', '2 coffees', 450);
    expense('Bought 2 shirts 1500', '2 shirts', 1_500);
    expense('Bought 500 g paneer 120', '500 g paneer', 120);
  });
  it('looks back for the day', () => {
    expense('Spent 450 lunch yesterday', 'Lunch', 450, '2026-12-24');
    expense('Spent 450 lunch Tue', 'Lunch', 450, '2026-12-22');
    expense('Paid 900 dentist on 20 Dec', 'Dentist', 900, '2026-12-20');
    expense('Paid 900 dentist on 30th', 'Dentist', 900, '2026-11-30');
  });
  it('stays a task when it is not clearly money already spent', () => {
    expectDraft('Paid 300 and 200 for snacks', { amount: null }, true);
    expectDraft('Spent 450 lunch tomorrow', { amount: rupees(450) }, true);
    expectDraft('Lunch 450', { title: 'Lunch 450', amount: rupees(450), category: 'Food' }, true);
    expectDraft('Bought 500 ml milk', {}, true);
    expectDraft('Pay Ravi 500', { kind: 'task', title: 'Pay Ravi 500' });
    expectDraft('Got paid 50000', { kind: 'task' });
    expectDraft('Apply for paid leave 29 Dec', { kind: 'task', date: '2026-12-29' });
    expectDraft('Call 9876543210', { kind: 'task', amount: null });
  });
  it('warns before a bill is counted twice', () => {
    expectDraft('Paid rent 20000', { title: 'Paid rent 20000' }, true);
    expect(read('Paid rent 20000').doubt).toContain('count it twice');
  });
});

describe('monthly bills', () => {
  const bill = (line: string, title: string, amount: number, dueDay: number, billKind: string) =>
    expectDraft(line, { kind: 'bill', title, amount: rupees(amount), dueDay } as Partial<Draft>) ??
    expect(read(line).draft.billKind).toBe(billKind);

  it('reads day, amount and type in any order', () => {
    bill('Car EMI ₹15,000 monthly on 10', 'Car EMI', 15_000, 10, 'EMI');
    bill('5th of every month pay SIP 5k', 'SIP', 5_000, 5, 'SIP');
    bill('Netflix 649 every 12th', 'Netflix', 649, 12, 'Bill');
    bill('Credit card 12000 every month on 28th', 'Credit card', 12_000, 28, 'Card bill');
    bill('Rent 18000 on the last day of every month', 'Rent', 18_000, 31, 'Rent');
  });
  it('is first due today when today is the day', () => {
    expect(describeDraft(read('Rent 18000 on 25th every month').draft, TODAY)).toContain(
      'first due 25 Dec 2026',
    );
  });
  it('stays a task when a part is missing', () => {
    expectDraft('Netflix 649 every month', { amount: rupees(649), dueDay: null }, true);
    expectDraft('Rent 18000 on 45th every month', {}, true);
    expectDraft('Rent 18000 on 5th every month from March', {}, true);
    expectDraft('Send report every month', {}, true);
    expectDraft('Submit monthly report 28 Dec', { kind: 'task', date: '2026-12-28' });
  });
});

describe('checks before saving', () => {
  const problem = (line: string, change: Partial<Draft> = {}, as?: DraftKind) =>
    draftProblem({ ...read(line, as).draft, ...change }, TODAY);

  it('accepts complete drafts', () => {
    for (const line of ['Call mom', 'Dentist Tue 4pm', 'Spent 450 lunch', 'Rent 9000 5th monthly'])
      expect(problem(line)).toBeNull();
  });
  it('explains what is missing', () => {
    expect(problem('Call mom', { title: ' ' })).toContain('few words');
    expect(problem('Call mom', { date: '' })).toContain('day');
    expect(problem('Call mom', {}, 'event')).toContain('start time');
    expect(problem('Call mom', {}, 'expense')).toContain('amount');
    expect(problem('Rent 9000', {}, 'bill')).toContain('day of the month');
    expect(problem('Movie 11pm 90 min')).toContain('midnight');
    expect(problem('Dentist 4pm', { minutes: null })).toContain('minutes');
    expect(problem('Spent 450 lunch', { date: '2026-12-26' })).toContain('future');
    expect(problem('Credit card 12000 on 28th monthly', { alreadyLogged: null })).toContain(
      'already logged',
    );
  });
});

describe('correcting a line', () => {
  it('reads the line again when the kind is changed', () => {
    const { draft } = switchKind(newEntry('Lunch 450', TODAY), 'expense', TODAY);
    expect(draft).toMatchObject({ kind: 'expense', title: 'Lunch', amount: rupees(450) });
  });
  it('keeps corrections while typing goes on and when the kind changes', () => {
    let entry = newEntry('Lunch 450', TODAY);
    entry = switchKind(entry, 'expense', TODAY);
    entry = { ...entry, draft: { ...entry.draft, category: 'Fun' } };
    entry = retype(entry, 'Lunch 4500', TODAY);
    expect(entry.draft).toMatchObject({ kind: 'expense', category: 'Fun', amount: rupees(4_500) });
    expect(switchKind(entry, 'bill', TODAY).draft.category).toBe('Fun');
  });
  it('understands the same when a line is typed letter by letter', () => {
    for (const line of [
      'Dentist Tue 4pm',
      'Physio tomorrow 7am 45 min',
      'Spent 450 lunch yesterday',
      'Rent 18000 on 5th every month',
      'Call mom',
      'Credit card 12000 every month on 28th',
    ]) {
      let entry = newEntry('', TODAY);
      for (let end = 1; end <= line.length; end++) entry = retype(entry, line.slice(0, end), TODAY);
      expect(entry, line).toEqual(newEntry(line, TODAY));
    }
  });
  it('starts afresh when the box is emptied', () => {
    const entry = switchKind(newEntry('Lunch', TODAY), 'event', TODAY);
    expect(retype(retype(entry, '', TODAY), 'Call mom', TODAY).draft.kind).toBe('task');
  });
});

describe('clear your head', () => {
  it('reads every line, without list marks or blank lines', () => {
    const entries = readLines(
      '- Call mom\r\n\n2. Dentist Tue 4pm\n[ ] Spent 450 lunch\n---\n• Read',
      TODAY,
    );
    expect(entries.map(({ draft }) => [draft.kind, draft.title])).toEqual([
      ['task', 'Call mom'],
      ['event', 'Dentist'],
      ['expense', 'Lunch'],
      ['task', 'Read'],
    ]);
  });
  it('keeps corrections for lines that did not change', () => {
    const [first] = readLines('Call mom', TODAY);
    const corrected = { ...first, draft: { ...first.draft, title: 'Call Amma' } };
    const again = readLines('Call mom\nCall mom', TODAY, [corrected]);
    expect(again.map(({ draft }) => draft.title)).toEqual(['Call Amma', 'Call mom']);
  });
});
