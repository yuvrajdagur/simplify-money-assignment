import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

const API = 'http://192.168.1.3:4010';

// Amounts arrive in paise. Show them the Indian way: ₹1,23,456.78
function money(minor, currency) {
  const abs = Math.abs(minor);
  const whole = String(Math.floor(abs / 100));
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? rest + ',' + whole.slice(-3) : whole;
  const symbol = currency === 'INR' ? '₹' : currency + ' ';
  return (minor < 0 ? '-' : '') + symbol + grouped + '.' + String(abs % 100).padStart(2, '0');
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
    page.items.forEach(t => byId.set(t.id, t));
    cursor = page.next_cursor;
    token = page.sync_token;
  } while (cursor);

  do {
    const url = `${API}/v1/transactions/changes?since=${encodeURIComponent(token)}&limit=100` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const page = await getJson(url);
    page.items.forEach(t => {
      const old = byId.get(t.id);
      if (t.deleted) byId.delete(t.id);                 // removed
      else if (!old || Date.parse(t.updated_at) >= Date.parse(old.updated_at))
        byId.set(t.id, t);                              // new or newer
    });
    cursor = page.next_cursor;
  } while (cursor);

  return [...byId.values()].sort(
    (a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));
}

export default function App() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');

  useEffect(() => {
    loadAll()
      .then(data => { setItems(data); setMessage(data.length + ' transactions'); })
      .catch(e => setMessage('Could not load: ' + e.message));
  }, []);

  return (
    <View style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <Text>{message}</Text>
      <FlatList
        data={items}
        keyExtractor={t => t.id}
        renderItem={({ item }) => (
          <View style={{ paddingVertical: 10 }}>
            <Text>{item.merchant || 'Unknown merchant'}</Text>
            <Text>
              {item.direction === 'debit' ? '- ' : '+ '}
              {money(item.amount_minor, item.currency)} · {item.status}
            </Text>
          </View>
        )}
      />
    </View>
  );
}