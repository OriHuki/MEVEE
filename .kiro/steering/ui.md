---

inclusion: fileMatch

fileMatchPattern: "public/**"

---

# UI look rules

- **Look: Picnic.** A light page with a red checked cloth across the top (CSS gradients) and white rounded cards. Font: `system-ui`. Corners: 12px.
- **Colors:**
  - page `#fff8ec`
  - card `#ffffff`
  - text `#33231d`
  - quiet text `#6e5a50`
  - main button `#b92d25`
  - done `#24602f` on `#e0f1dc`
  - missing `#8a4b00` on `#ffe9c2`
  - error `#9c1f18` on `#fde4e0`
  - bar `#4c9a4f`
- **Variables:** all colors are CSS variables at the top of `style.css`.
- **Buttons:** only one strong button per form. Remove, Cancel claim and Delete look quieter.
- **Items:** each item shows a Missing label and a bar of how much is claimed. Missing 0 looks different, not only by color (for example, a "Done" word or a check mark).
- **Access:** buttons and fields are at least 44px high. Text contrast is at least 4.5 to 1. Keyboard focus is visible.
- **Small screens:** works at 390px wide with no sideways scrolling.
- **Limits:** no packages, no web fonts, no images. User text is still shown with `textContent`.
