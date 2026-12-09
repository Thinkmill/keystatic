---
'@keystatic/core': patch
---

Fix Keystatic Cloud sign-in sometimes ending on `Bad response: 400 {"error":"invalid_grant","error_description":"Invalid code"}` although the sign-in succeeded. The OAuth callback exchanged the authorization code again whenever it re-rendered with a new router object (and twice in React StrictMode); it now exchanges each code once.
