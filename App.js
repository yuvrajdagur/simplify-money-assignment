import { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { File, Paths } from 'expo-file-system';

import { money, tidy, totals, label, when, applyChange } from './logic';
import { StatusBar } from 'expo-status-bar';

// Can be changed in the app, so it works with any computer
let API = 'http://192.168.1.3:4010';
const addressFile = () => new File(Paths.document, 'server.txt');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// If the server is busy or briefly broken, wait and try again (5 tries).
async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    // Give up if the server does not answer in 10 seconds
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 10000);
    let res;
    try {
      res = await fetch(url, { signal: stop.signal });
      if (res.ok) return await res.json();
    } finally {
      clearTimeout(timer);
    }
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
    page.items.forEach(raw => applyChange(byId, raw));
    cursor = page.next_cursor;
  } while (cursor);

  return [...byId.values()].sort((a, b) => b.time - a.time);
}

// The saved copy on the phone. We write a temporary file first, so that
// closing the app halfway through cannot destroy the only good copy.
const savedFile = () => new File(Paths.document, 'payments.json');
const tempFile = () => new File(Paths.document, 'payments.tmp');

async function readSaved() {
  for (const file of [savedFile(), tempFile()]) {
    try {
      if (file.exists) return JSON.parse(await file.text());
    } catch {
      // damaged file: try the next one
    }
  }
  return null;
}

async function writeSaved(data) {
  const temp = tempFile();
  if (!temp.exists) temp.create();
  temp.write(JSON.stringify(data));
  const saved = savedFile();
  if (saved.exists) saved.delete();
  await temp.move(saved);
}

export default function App() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [index, setIndex] = useState(0); // 0 = newest month
  const [search, setSearch] = useState('');
  const [address, setAddress] = useState(API);
  const [selected, setSelected] = useState(null); // the tapped payment

  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false); // stops two syncs running at the same time

  // Get fresh data. If it fails, what is on screen stays there.
  async function refresh(savedAt) {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    try {
      const data = await loadAll();
      const now = Date.now();
      setItems(data);
      setMessage(data.length + ' transactions · Updated ' + when(now));
      try {
        await writeSaved({ items: data, savedAt: now });
      } catch {
        setMessage('Updated, but could not save a copy on this phone');
      }
    } catch (e) {
      setMessage(savedAt
        ? 'Offline. Showing data saved on ' + when(savedAt) + '. Pull down to retry.'
        : 'Could not load. Pull down to retry. (' + e.message + ')');
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        if (addressFile().exists) {
          API = await addressFile().text();
          setAddress(API);
        }
      } catch {
        // keep the default address
      }
      const saved = await readSaved();
      if (saved) {
        setItems(saved.items);
        setMessage('Saved on ' + when(saved.savedAt) + '. Checking for updates...');
      }
      await refresh(saved ? saved.savedAt : null);
    })();
  }, []);

  async function connect() {
    API = address.trim().replace(/\/+$/, '');
    try {
      const file = addressFile();
      if (!file.exists) file.create();
      file.write(API);
    } catch {
      // not being able to remember it should not stop the sync
    }
    await pull();
  }

  async function pull() {
    const saved = await readSaved();
    await refresh(saved ? saved.savedAt : null);
  }

  const months = [...new Set(items.map(t => t.month))];
  const month = months[index];
  const inMonth = items.filter(t => t.month === month);
  const { spent, earned } = totals(inMonth);
  // Search looks through all months, by shop name
  const words = search.trim().toLowerCase();
  const shown = words
    ? items.filter(t => t.merchant.toLowerCase().includes(words))
    : inMonth;

  return (
    <View style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
            <StatusBar style="dark" />
      <Text>{message}</Text>
      <TextInput
        value={address}
        onChangeText={setAddress}
        onSubmitEditing={connect}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="Server address, like http://192.168.1.3:4010"
        placeholderTextColor="#777"
        style={{ borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 10, color: '#000' }}
      />
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search shop name (all months)"
        placeholderTextColor="#777"
        style={{ borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 10, color: '#000' }}
      />
      {words !== '' && <Text style={{ paddingVertical: 8 }}>{shown.length} results</Text>}
      {month && words === '' && (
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
        key={words ? 'search' : month}
        data={shown}
        keyExtractor={t => t.id}
        refreshing={refreshing}
        onRefresh={pull}
        renderItem={({ item }) => (
          <Pressable onPress={() => setSelected(item)} style={{ paddingVertical: 10 }}>
            <Text>{item.merchant}</Text>
            <Text style={{ color: '#666' }}>{when(item.time)}</Text>
            <Text>
              {item.isDebit ? '- ' : '+ '}{money(item.paise)}
              {item.ownTransfer ? ' · Own transfer' : ''}
              {item.status === 'PENDING' ? ' · Pending' : ''}
            </Text>
          </Pressable>
        )}
      />
      <Modal visible={selected !== null} animationType="slide" onRequestClose={() => setSelected(null)}>
        {selected && (
          <ScrollView style={{ backgroundColor: '#fff' }} contentContainerStyle={{ padding: 20, paddingTop: 50 }}>
            <Pressable onPress={() => setSelected(null)}>
              <Text style={{ paddingVertical: 12 }}>◀ Back</Text>
            </Pressable>
            <Text style={{ fontSize: 20, fontWeight: 'bold' }}>{selected.merchant}</Text>
            <Text style={{ fontSize: 20 }}>{selected.isDebit ? '- ' : '+ '}{money(selected.paise)}</Text>
            <Text>{when(selected.time)}</Text>
            <Text>Account ending {selected.account}</Text>
            <Text>{selected.ownTransfer ? 'Own transfer (not counted)' : ''}</Text>
            <Text style={{ fontWeight: 'bold', paddingVertical: 12 }}>Everything the bank sent</Text>
            {Object.entries(selected.raw).map(([name, value]) => (
              <Text key={name} style={{ paddingVertical: 2 }}>
                {name}: {typeof value === 'object' ? JSON.stringify(value) : String(value)}
              </Text>
            ))}
          </ScrollView>
        )}
      </Modal>
    </View>
  );
}