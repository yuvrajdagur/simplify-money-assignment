# Track app: Simplify Money frontend assignment

A React Native (Expo) screen that shows bank transactions month by month.

Android build: https://expo.dev/accounts/yuvrajdagur/projects/track-app/builds/be1aa144-c3b0-4b79-abdf-fc2e9c1641c0

## Run it

1. Start the mock API: clone `github.com/simplify-money/track-api-mock` and run `node server.js`.
2. In this folder run `npm install && npx expo start`, then scan the QR code with Expo Go.
3. In the server box, type `http://<your computer's IP>:4010` and press Enter. The phone and computer must be on the same Wi-Fi.

Tests: `node --test logic.test.mjs`

## Decision log

## Decision Log

1. **Expo:** Since I was new to React Native, I decided to use Expo because it made setting up the project and testing it on a real phone much easier and faster than using bare React Native.

2. **Handling API errors:** I added retries for 429 and 5xx errors, with a maximum of 5 attempts. I also made sure to follow the `Retry-After` header whenever the server provided one. Initially, I was stopping after the first error, which caused a "server error 429" message on my phone.

3. **Handling duplicate records:** I used IDs to identify records and make sure that the same record doesn't appear more than once.

4. **Applying updates:** Instead of applying updates one by one, I wait until the full list is available and then apply the latest version of each record. This prevents an older update from overwriting a newer one.

5. **Keeping data consistent:** The server returns data in two different formats, so I created a `tidy()` function to convert both formats into one consistent structure.

6. **Transfers and pending payments:** I decided not to count transfers between my own accounts or pending payments as income or expenses, since they don't represent actual money spent or earned.

7. **Refunds:** I'm currently treating refunds as income because that's how the checkpoint expects them to be handled. However, I'm not completely sure this is the best approach, as users might expect refunds to reduce their total spending instead.

8. **Saving and updating data:** Before updating anything, I save a copy of the current data to a file and display it on screen. This way, if an update fails, the existing data is still visible instead of disappearing.

9. **Refreshing data:** For now, I download all the data every time the user refreshes. It's a simpler approach than managing sync tokens, although it can take more time.

10. **Server configuration:** I added a field where the server address can be entered manually because the reviewer's computer might use a different IP address than mine.

## What the data made me decide

| What I saw | What I chose | With more time |
|---|---|---|
| Two record formats | Convert to one | Validate fields and report unknown formats |
| Foreign currency with a rupee value | Use the rupee value | Show the original amount in the list, handle a missing rupee value |
| Late edits and deletes | Apply by ID, newest wins | Fetch only changes |
| Server errors and rate limits | Wait and retry | Show sync progress |

## AI disclosure

I used Claude. It wrote most of the code, the tests and the build settings, and drafted this README and the PR review. I set up the project, ran it on my phone, tested it and reported the errors.

**Where the AI was wrong.** Its first version stopped at any server error:

```js
const res = await fetch(url);
if (!res.ok) throw new Error('Server error ' + res.status);
```

On my phone this showed "server error 429" and no data. The fixed version waits and tries again:

```js
const temporary = res.status === 429 || res.status >= 500;
if (!temporary || attempt === 5) throw new Error('Server error ' + res.status);
await sleep(seconds * 1000);
```

The first version also read only one of the two record formats.

## Unfinished

- Every refresh downloads all pages again. An interrupted sync starts over.
- The first load is slow and shows no progress.
- Tests cover money, formats, month, totals and changes.
