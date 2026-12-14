---
'@keystatic/core': minor
---

Add a `slugFields` option to collections so an entry's path can be built from more than one slug field, e.g. `slugFields: ['locale', 'slug']` with `path: 'src/content/blog/*/*'`. Each `*` in the path is replaced by the slug of the field at the same position.
