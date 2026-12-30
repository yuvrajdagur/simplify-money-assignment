// Amounts are kept in paise. Show them the Indian way: ₹1,23,456.78
export function money(paise) {
  const abs = Math.abs(paise);
  const whole = String(Math.floor(abs / 100));
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? rest + ',' + whole.slice(-3) : whole;
  return (paise < 0 ? '-' : '') + '₹' + grouped + '.' + String(abs % 100).padStart(2, '0');
}

// The server writes payments in two different ways. Turn both into one shape.
export function tidy(t) {
  const old = t.amount !== undefined;
  const time = old ? t.txn_time * 1000 : Date.parse(t.occurred_at);
  return {
    id: t.id,
    raw: t, // everything the bank sent, for the details screen
    account: old ? t.account : t.account_id.replace('acc_', ''),
    time,
    // Month in Indian time (UTC + 5 hours 30 minutes)
    month: new Date(time + 19800000).toISOString().slice(0, 7),
    isDebit: old ? t.type === 'DR' : t.direction === 'debit',
    // Dollar payments come with their rupee value in fx.inr_minor
    paise: old ? Math.round(Number(t.amount) * 100) : (t.fx ? t.fx.inr_minor : t.amount_minor),
    merchant: (old ? t.merchant_name : t.merchant) || 'Unknown merchant',
    status: t.status,
    // Money moved between your own accounts
    ownTransfer: Boolean(t.linked_account) || t.counterparty?.type === 'OWN_ACCOUNT',
    updated: t.updated_at ? Date.parse(t.updated_at) : 0,
  };
}

// Spent and earned. Own transfers and unfinished payments are not counted.
export function totals(list) {
  let spent = 0;
  let earned = 0;
  list.forEach(t => {
    if (t.ownTransfer || t.status !== 'POSTED') return;
    if (t.isDebit) spent += t.paise;
    else earned += t.paise;
  });
  return { spent, earned };
}

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const label = m => NAMES[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4);

// Date and time in Indian time, like 9 Oct 2026, 19:12
export function when(time) {
  const d = new Date(time + 19800000).toISOString();
  return Number(d.slice(8, 10)) + ' ' + label(d.slice(0, 7)) + ', ' + d.slice(11, 16);
}



// One later change: delete it, or keep whichever version is newest.
export function applyChange(byId, raw) {
  if (raw.deleted) return byId.delete(raw.id);
  const next = tidy(raw);
  const old = byId.get(next.id);
  if (!old || next.updated >= old.updated) byId.set(next.id, next);
}
