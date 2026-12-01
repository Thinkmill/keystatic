---
'@keystatic/core': patch
---

Only record existing files in `initialFiles` during `parseEntry` so missing asset or content paths are not requested for deletion on save or delete.
