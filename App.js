import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

const API = 'http://192.168.1.19:4010';

// Amounts are kept in paise. Show them the Indian way: ₹1,23,456.78
function money(paise) {
  const abs = Math.abs(paise);
  const whole = String(Math.floor(abs / 100));
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? rest + ',' + whole.slice(-3) : whole;
  return (paise < 0 ? '-' : '') + '₹' + grouped + '.' + String(abs % 100).padStart(2, '0');
}

// The server writes payments in two different ways. Turn both into one shape.
function tidy(t) {
  const old = t.amount !== undefined;
  const time = old ? t.txn_time * 1000 : Date.parse(t.occurred_at);
  return {
    id: t.id,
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

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// If the server is busy or briefly broken, wait and try again (5 tries).
async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    const temporary = res.status === 429 || res.status >= 500;
    if (!temporary || attempt === 5) throw new Error('Server error ' + res.status);
    const seconds = Number(res.headers.get('Retry-After')) || attempt;
    await sleep(seconds * 1000);
  }
}

// Step 1: get the full list. Step 2: apply later changes.
async function loadAll() {
  const byId = new Map();
  let cursor = null;
  let token = null;

  do {
    const url = `${API}/v1/transactions?limit=100` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const page = await getJson(url);
    page.items.forEach(t => byId.set(t.id, tidy(t)));
    cursor = page.next_cursor;
    token = page.sync_token;
  } while (cursor);

  do {
    const url = `${API}/v1/transactions/changes?since=${encodeURIComponent(token)}&limit=100` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const page = await getJson(url);
    page.items.forEach(raw => {
      if (raw.deleted) return byId.delete(raw.id);
      const next = tidy(raw);
      const old = byId.get(next.id);
      if (!old || next.updated >= old.updated) byId.set(next.id, next); // newest wins
    });
    cursor = page.next_cursor;
  } while (cursor);

  return [...byId.values()].sort((a, b) => b.time - a.time);
}

// Spent and earned. Own transfers and unfinished payments are not counted.
function totals(list) {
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
const label = m => NAMES[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4);

export default function App() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [index, setIndex] = useState(0); // 0 = newest month

  useEffect(() => {
    loadAll()
      .then(data => { setItems(data); setMessage(data.length + ' transactions'); })
      .catch(e => setMessage('Could not load: ' + e.message));
  }, []);

  const months = [...new Set(items.map(t => t.month))];
  const month = months[index];
  const shown = items.filter(t => t.month === month);
  const { spent, earned } = totals(shown);

  return (
    <View style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <Text>{message}</Text>
      {month && (
        <View style={{ paddingVertical: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Pressable onPress={() => setIndex(Math.min(index + 1, months.length - 1))}>
              <Text style={{ padding: 12 }}>◀ Older</Text>
            </Pressable>
            <Text style={{ padding: 12, fontWeight: 'bold' }}>{label(month)}</Text>
            <Pressable onPress={() => setIndex(Math.max(index - 1, 0))}>
              <Text style={{ padding: 12 }}>Newer ▶</Text>
            </Pressable>
          </View>
          <Text>Spent: {money(spent)}</Text>
          <Text>Earned: {money(earned)}</Text>
        </View>
      )}
      <FlatList
        key={month}
        data={shown}
        keyExtractor={t => t.id}
        renderItem={({ item }) => (
          <View style={{ paddingVertical: 10 }}>
            <Text>{item.merchant}</Text>
            <Text>
              {item.isDebit ? '- ' : '+ '}{money(item.paise)}
              {item.ownTransfer ? ' · Own transfer' : ''}
              {item.status === 'PENDING' ? ' · Pending' : ''}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
