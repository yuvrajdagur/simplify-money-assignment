1. Retrying when the server is busy
What happened: my app showed "server error 429" and loaded nothing.
What I chose: wait and retry, up to 5 tries. If the server sends Retry-After, I wait that long.
What I rejected: stopping at the first error.
Help used: Claude found the cause in server.js and gave me the retry code.
Still missing: saved offline data and a retry button.


- Records came in two formats, so I convert both into one.
- Own-account transfers are not spending or income.
- Refunds count as income because that matches the checkpoint. I am not sure this is best for a user.
- Pending payments are shown but not counted.

"I show the saved copy first, then update. A failed update never removes what's on screen. I download everything again each time, which is simple but slow. With more time I'd fetch only the changes."