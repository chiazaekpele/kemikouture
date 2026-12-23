# Design

The shop is set like a glossy fashion magazine. Every drop is a new issue, and her clothes are the cover. Product facts are in PRODUCT.md. The tokens live in `src/app/globals.css`, so change values there only.

## Colour

Her brand colours are pink, white and black. The shop is printed on bubblegum baby-pink paper with black ink, and her hot pink is printed as solid slabs.

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#ffe5f2` | Page background: bubblegum baby pink (her request, 23 Dec 2026) |
| `ink` / `body` | `#0a0a0a` | Type, 2px rules, primary buttons, footer, next-drop band |
| `pink` | `#ff66c4` | Logo pink: the home page KEMIKOUTURE masthead, cover-line slabs, the add/shop button, banner, count badge, selection. Always with black text on it |
| `pink-ink` | `#b0157a` | Pink that's readable as text on white (sale prices, "few left") |
| `butter` → `lilac` | `#fff5af` → `#ffabf7` | The logo ring's gradient. Used only on the round price sticker |
| `wash` | `#ffd8ec` | Slightly deeper pink panels and photo placeholders |
| `rule` | `#f0b4d4` | Pink hairlines. Strong rules use `ink` |
| `muted` | `#5d5660` | Secondary text |

No other colours, no greys standing in for tints, and no gradients outside the sticker.

## Type

- **Bodoni Moda** (`font-display`) is a high-contrast Didone that echoes the logo's KK. Use it for the masthead (black, uppercase, `12.4cqi` so it always spans its container), titles (`title-hero`, `title-page`, `title-section`, `title-card`; heavy and tight) and italic cover lines (`cover-line`).
- **Schibsted Grotesk** (`font-sans`) is for everything you read or tap. Prices and codes use `figures` (lining numbers, not tabular, because tabular commas gap badly in this face).
- No eyebrow labels over headings. The issue strip (`issue-strip`) is the only small uppercase line.

## Shape and components

- Square corners everywhere, including panels, photos and inputs. Round shapes are kept for the price sticker, the logo badge and small choice chips.
- Structure comes from rules, not shadows: 2px ink under the header, section headings and page headers, and 15% ink between list rows.
- Buttons: `btn-primary` (ink), `btn-pink` (the buying action), `btn-secondary` (2px ink outline). All are at least 48px tall and bold.
- Product card: photo with the piece code (`04-12`) printed on a white tag at the top-left corner, then the name and a bold price. A sold-out piece greys out with a black "Sold out" band across the bottom.
- Lists of categories, drops and menu links are set as contents-page headlines (big Bodoni, italic on hover, an arrow on the right).

## Layout signatures

- Home: masthead → issue strip → cover (the star piece's photo to the fold, a pink cover line, a white name-and-sizes slab, a tilted price sticker, a black buy bar) → contents column (desktop) → black next-drop band → uneven spread (the first piece spans 2×2) → categories → italic about line between rules → pink account box → black footer ending in the masthead.
- Never a row of equal tiles as page structure. Each spread leads with one oversized piece.

## Motion

The motion is the existing view transitions (`components/motion.tsx`): the product photo morphs from grid to product page, and things fade and rise a few pixels. The header and menu links settle in. Nothing loops.

## Screen sizes

The browsing pages (header, home, drops, shop, product, Our story, footer) keep the desktop arrangement at every width and shrink to fit, at the owner's request: phones look like the desktop page, scaled. In `globals.css`, the `sm`–`2xl` breakpoints are set to near zero so they always apply, and the root font-size is `clamp(12px, 1.111vw, 16px)`, so everything sized in rem scales with the screen. Headlines and header links scale by `vw`. Two narrow-width adjustments keep things readable: the Contents column puts the price under the name, and shop filters fold into a Filters bar above the grid.

Bag, checkout, account and admin are forms that must stack on a phone. They use the `f-sm`/`f-md`/`f-lg`/`f-xl` breakpoints, which keep the usual widths. Use those, not `sm:`/`lg:`, on any new form page.
