# PR #412 review

**Verdict: Request changes.** All 6 comments block the merge. Most important first.

## 1. Monthly total is wrong (Block)
**Where:** useTransactions.ts, monthTotal()
**Problem:** It adds every debit, including own-account transfers and pending payments. Dollars are added as rupees. It only counts the pages loaded so far.
**Why block:** Users trust this number with their money.
**Fix:** Skip own transfers and pending payments, use the rupee value, add in paise and load the full month.

## 2. Records and changes are missed (Block)
**Where:** useTransactions.ts, Txn and load()
**Problem:** The server sends two record formats, but the code reads only one. It never fetches later edits and deletions.
**Why block:** Payments show broken or out of date.
**Fix:** Convert both formats into one and apply changes by ID.

## 3. Server errors are not checked (Block)
**Where:** useTransactions.ts, load()
**Problem:** It never checks res.ok, so an error like 429 is treated as a list of payments.
**Why block:** The app can crash or lose the list the user was reading.
**Fix:** Check res.ok, wait and retry, and keep the old payments.

## 4. Payments can appear twice (Block)
**Where:** useTransactions.ts, load() and loadMore()
**Problem:** Scrolling can ask for the same page twice, and IDs are not checked.
**Why block:** Every payment must appear exactly once.
**Fix:** Run one load at a time and merge by ID.

## 5. Wrong for Indian users (Block)
**Where:** groupByMonth(), formatAmount() and the month header
**Problem:** Months use server time, not Indian time. Commas are not Indian style. Every currency shows ₹.
**Why block:** A payment can show in the wrong month or the wrong currency.
**Fix:** Group by Indian time and use one Indian money format that respects currency.

## 6. One error hides everything (Block)
**Where:** TrackScreen.tsx and useTransactions.ts
**Problem:** The error text replaces the whole list and never clears. Nothing is saved for offline use. List keys use row position. The server address only works on an emulator.
**Why block:** A network problem should not take away what the user could see.
**Fix:** Keep the list, add Retry, save data, use IDs as keys and make the address configurable.

**Good:** keeping the data logic separate from the screen is a nice start.
