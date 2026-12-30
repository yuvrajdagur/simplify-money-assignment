1. Retrying when the server is busy
What happened: my app showed "server error 429" and loaded nothing.
What I chose: wait and retry, up to 5 tries. If the server sends Retry-After, I wait that long.
What I rejected: stopping at the first error.
Help used: Claude found the cause in server.js and gave me the retry code.
Still missing: saved offline data and a retry button.