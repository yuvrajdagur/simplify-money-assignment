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