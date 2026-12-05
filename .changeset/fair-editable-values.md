---
'tabbable': patch
---

Exclude elements with an invalid `contenteditable` value (e.g. `"bogus"`, `"inherit"`) from focusable and tabbable results, since browsers don't focus them. A `contenteditable` value of `"false"` is now also excluded regardless of case (e.g. `"FALSE"` was previously treated as editable).
