import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, tidy, totals, applyChange } from './logic.js';

const pay = extra => ({
  id: 'a', account_id: 'acc_4821', occurred_at: '2026-10-05T10:00:00Z',
  direction: 'debit', amount_minor: 34900, status: 'POSTED', merchant: 'Shop',
  updated_at: '2026-10-05T10:00:00Z', ...extra,
});

test('money uses Indian commas and keeps paise', () => {
  assert.equal(money(12345678), '₹1,23,456.78');
  assert.equal(money(5), '₹0.05');
});

test('both record formats give the same amount', () => {
  const old = { id: 'b', account: '4821', txn_time: 1791000000, type: 'DR', amount: '349.00', status: 'POSTED' };
  assert.equal(tidy(old).paise, tidy(pay()).paise);
});

test('month follows Indian time', () => {
  assert.equal(tidy(pay({ occurred_at: '2026-09-30T20:00:00Z' })).month, '2026-10');
});

test('own transfers and pending payments are not counted', () => {
  const list = [
    pay(),
    pay({ counterparty: { type: 'OWN_ACCOUNT' } }),
    pay({ status: 'PENDING' }),
  ].map(tidy);
  assert.deepEqual(totals(list), { spent: 34900, earned: 0 });
});

test('an older change is ignored, and a delete removes', () => {
  const byId = new Map([['a', tidy(pay())]]);
  applyChange(byId, pay({ amount_minor: 1, updated_at: '2026-10-01T00:00:00Z' }));
  assert.equal(byId.get('a').paise, 34900);
  applyChange(byId, { id: 'a', deleted: true });
  assert.equal(byId.size, 0);
});
