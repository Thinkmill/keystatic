---
'@keystatic/core': patch
---

The Keystatic Cloud OAuth callback now exchanges an authorization code only once while it is mounted. Its effect ran twice in React StrictMode (development) and again whenever the router object changed, and each extra run sent a second token request that Keystatic Cloud rejects with `invalid_grant`.
