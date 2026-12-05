---
'tabbable': patch
---

Fix elements inside the shadow tree of an inert shadow host being considered tabbable/focusable:

- Any `inert` attribute value, including `inert="false"`, now makes an element inert since `inert` is a [boolean attribute](https://html.spec.whatwg.org/multipage/interaction.html#the-inert-attribute) (affected `tabbable()` and `focusable()` with `getShadowRoot`).
- `isTabbable()` and `isFocusable()` now check for inert shadow hosts (and their inert ancestors) at every level of shadow DOM nesting, as well as for inert slots and slot containers an element is slotted into (open shadow roots only). An active modal `<dialog>` still escapes the inertness of its ancestors.
