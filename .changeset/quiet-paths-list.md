---
'@keystatic/core': patch
---

Fix `reader.collections.*.list` and `reader.collections.*.all` returning no entries or the wrong slugs when the collection `path` continues after the wildcard, e.g. `packages/*/docs/`
