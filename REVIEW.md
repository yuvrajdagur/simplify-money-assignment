## 1. Server errors are not checked (Blocker)
**Where:** useTransactions.ts, load()

**Problem:** The code never checks if the request worked. It reads body.items even when the server sends an error like 429 or 500.

**What the user sees:** The app can crash. And if loading fails, the list is emptied and the user only sees "Something went wrong", with no way to retry.

**Fix:** Check res.ok first. Try again after a short wait if the server is busy. Keep the old payments on screen and show a retry option.

## 2. Same payments can appear twice (Blocker)
**Where:** useTransactions.ts, load() and loadMore

**Problem:** Scrolling can call loadMore again before the first call finishes. Both ask for the same page. Also, new items are just added to the old list without checking IDs.

**What the user sees:** Repeated payments and wrong monthly totals.

**Fix:** Do not start a new load while one is running. Merge payments by ID.

## 3. Monthly spent total is wrong (Blocker)
**Where:** useTransactions.ts, monthTotal()

**Problem:** It adds every debit. That includes transfers between the user's own accounts and pending payments. Dollar payments are added as if they were rupees. It also divides by 100 before adding, which can cause small decimal errors. It only counts pages loaded so far.

**What the user sees:** A spent amount that is wrong, and that changes as they scroll.

**Fix:** Skip own transfers and pending payments. Use the rupee value for foreign payments. Add in paise and convert only when showing it. Load the full month before showing a total.

## 4. Month and money format are wrong for India (Should fix)
**Where:** useTransactions.ts, groupByMonth(); TrackScreen.tsx, formatAmount() and header

**Problem:** The month is cut from the server time without changing it to Indian time. Amounts use en-US commas, the header has no commas, and every currency gets a ₹ sign.

**What the user sees:** A payment made just after midnight on the 1st can appear in last month. ₹1,23,456 shows as ₹123,456. A dollar amount looks like rupees.

**Fix:** Group by Indian time. Use one Indian money format everywhere and respect the currency.

## 5. Half the records and later changes are ignored (Blocker)
**Where:** useTransactions.ts, Txn type and load()

**Problem:** The code expects only one record format, but the server sends two. It also never asks for later edits and deletions.

**What the user sees:** Missing names, broken amounts, and old or deleted payments still showing.

**Fix:** Convert both formats into one. Fetch the changes and apply them by ID.

## 6. Screen problems (Should fix)
**Where:** TrackScreen.tsx; useTransactions.ts, API

**Problem:** List keys use the row position. One error replaces the whole list. There is no offline copy. The server address 10.0.2.2 only works on an Android emulator.

**What the user sees:** Rows may mix up when the list changes. Without internet there is nothing to see, and on a real phone it cannot connect.

**Fix:** Use the payment ID as the key. Keep the list and show a small error with Retry. Save data on the phone. Make the server address configurable.

## Verdict: Request changes
I would not merge this yet. Fix first:
1. Wrong totals (bug 3), because users trust these numbers with their money.
2. Missing and wrong records (bug 5).
3. Server errors (bug 1).

The split between the data hook and the screen is a good start.