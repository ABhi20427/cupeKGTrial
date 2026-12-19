# CuPe-KG UI Redesign: Magazine Style

Date: 2026-12-19
Status: draft, awaiting approval

## Intent

CuPe-KG is going to be a public website for anyone exploring India's heritage, not a college demo. The current UI works, but it looks like separate pieces: each component has its own colours, gradients and style. The goal is one consistent, editorial "magazine" look, in the spirit of National Geographic or Google Arts & Culture. Photography and elegant type lead, and every screen feels part of the same publication.

## Goals

- One visual system (colours, type, spacing, corners, shadows, motion) used by every screen and component, defined in one place.
- Photo-led, editorial presentation of each heritage site: a large cover image, a serif headline and long-form reading comfort.
- Calm map that lets the site markers stand out.
- Works well on phones as well as desktop.
- Light mode is the default. Dark mode uses the same system with swapped colour tokens.
- Missing photos look intentional, never broken.

## Non-goals

- No new features and no behaviour changes. Every flow that passes today's UI test must still pass.
- No backend changes (beyond serving optimised image files).
- No switch of framework or styling approach. It stays React with plain CSS files, with no Tailwind and no component library.

## Anti-goals (failure even if it technically works)

- It looks like a generic template or "AI dashboard" (purple gradients, glassmorphism everywhere).
- Grey boxes or broken-image icons where photos should be.
- Text over photos that is hard to read.
- Pages that load slowly because of multi-megabyte images (several current images are 2–7 MB).
- Indian-language text (Hindi, Tamil and so on) rendering in mismatched fallback fonts.

## Constraints and current state

- 12 component CSS files (~150 KB) with hard-coded colours. `styles/variables.css` exists but is mostly unused.
- 35 locations. Only 11 have a real main photo in `public/assets/images/<id>.jpg`. 24 are missing or 0 bytes. Most files in `historical/` are 50–80-byte placeholders. Only Agra, Ajanta and Varanasi have real historical images.
- Map tiles: OpenStreetMap standard (colourful, busy). CARTO's muted tiles now need an API key.
- The app supports 10 languages via i18next.
- Screens and components in scope: Header (with search, language switcher, theme toggle, nav menu, About and Contact popups), Map and markers, Route lines, InfoPanel, Timeline, Historical View, Cultural Intelligence modal, Route Preferences modal, Nearby Places, Graph Visualization, Chat widget, Error Boundary.

## Approaches considered

1. **Warm and clean** (Airbnb or Google Arts & Culture): quiet, white cards, one accent. Safest, but less distinctive.
2. **Dark and dramatic** (Apple Maps at night): striking, but long reading is tiring. Kept only as the dark-mode variant.
3. **Magazine / editorial** (National Geographic): full-bleed photos, serif headlines, long-form layout. **Chosen by the user.** Its weakness is that it needs real photos, which is handled under "Photos" below.

## Design

### 1. Design tokens (single source of truth)

A new `src/styles/tokens.css` defines CSS custom properties. Every component uses only these. No hard-coded colours remain in component CSS.

- **Colour (light):** paper `#FAF7F2` (background), surface `#FFFFFF`, ink `#1C1917` (text), ink-muted `#57534E`, rule `#E7E2D9` (hairlines), accent `#B4441B` (terracotta: links, primary buttons, active states), accent-ink `#FFFFFF`.
- **Category colours** (markers, chips; muted and earthy): religious `#B4441B`, historical `#2F5D50`, cultural `#B8860B`, natural `#4D7C0F`, educational `#3B5B8C`.
- **Colour (dark):** paper `#14110F`, surface `#1F1B18`, ink `#F5F0E8`, ink-muted `#A8A29E`, rule `#2E2925`, accent `#E07A4F`.
- **Type:**
  - Display serif: **Fraunces** for headlines, site names and pull-quotes.
  - Body sans: **Inter** for UI and body text.
  - Indian scripts: the matching **Noto Sans / Noto Serif** family for each script (Devanagari, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Gurmukhi), added to the font stacks.
  - Loaded from Google Fonts with `display=swap`.
  - Scale: 12 / 14 / 16 / 18 / 22 / 28 / 36 / 48 / 64 px.
- **Spacing:** 4-px base scale (4, 8, 12, 16, 24, 32, 48, 64).
- **Corners:** 4 px (inputs and chips), 12 px (cards and panels). No pill-shaped gradients.
- **Shadows:** two levels only: a soft card shadow and a raised-panel shadow.
- **Motion:** 150 ms (hover) and 250 ms (panels), one easing curve, respecting `prefers-reduced-motion`.
- Remove: all purple/pink/orange gradients, glass blur effects and emoji used as icons (🧠, 💫, 🤖), replacing them with one simple line-icon set drawn as inline SVG.

### 2. Map

- OSM tiles stay (free, no key), muted with a CSS filter on the tile layer: a light desaturate and warm tint in light mode, and darkened in dark mode.
- Markers are replaced with small round pins in the category colour with a white ring. The selected pin is larger with an accent ring.
- Route lines use the accent colour with a subtle dashed or animated style.

### 3. Header

A slim bar on paper with a hairline bottom border, holding:

- **Left:** the wordmark "CuPe·KG" in Fraunces.
- **Centre:** a search field with a square-ish 4 px radius.
- **Right:** text-style buttons (Create Route as the single accent-filled button; Nearby, Graph and Cultural AI as quiet text buttons), the language switcher, the theme toggle and the menu.

On phones (under 768 px), the actions collapse into the menu and search becomes an icon that expands.

### 4. Site "story" panel (InfoPanel)

The centrepiece of the magazine look:

- **Cover:** a full-bleed photo filling the top ~45% of the panel, with a dark gradient at the bottom. A small uppercase category kicker, the site name in large Fraunces, and the place and period sit on the photo in white.
- **Tabs** (History / Culture / Stories) become simple text tabs with an accent underline.
- **History:** the body text is set for reading (18 px, ~65-character lines, 1.6 line height) with a drop cap on the first paragraph. Period and dynasty sit in a small "fact box" with hairline rules.
- **Culture:** each fact is a numbered item.
- **Stories:** each legend is set as a pull-quote (large serif italic) followed by its text.
- **Footer:** Explore Route is the accent button. Ask Cultural AI is a quiet secondary button.
- **Width:** 440 px on desktop. On phones it becomes a bottom sheet that can be dragged between half and full height.

### 5. Missing-photo cover

When a site has no real photo (24 of 35 today), the cover is a designed "typographic cover", never a grey box:

- the category colour as background,
- a subtle line pattern,
- the site name in large Fraunces,
- the period underneath.

It looks like a book cover, on purpose. The same component is used everywhere a site image appears (story panel, nearby cards, historical view, timeline items).

### 6. Other screens, same system

- **Cultural Intelligence modal:** becomes a long-form "feature article": a cover (photo or typographic) and a serif headline, with sections as chapters (Overview, Historical Context, Connections, Stories, Guide) in a left-side table of contents on desktop and top tabs on phones. The purple gradient and robot emoji are removed.
- **Route Preferences modal:** a clean form on surface. Interests become outlined chips that fill with the accent when chosen, with clear section headings in serif and the primary button in accent.
- **Timeline:** a drawer on paper. Eras become serif "chapter" headings with a thin vertical rule and category-coloured dots.
- **Historical View:** a full-screen dark "gallery" layout with a large image (or typographic cover), a serif headline and captions in Inter.
- **Nearby Places:** a list of cards with a thumbnail (photo or mini typographic cover), name, distance and category chip.
- **Graph Visualization:** a dark paper background in place of the blue gradient. Node colours use the category tokens, and labels use Inter.
- **Chat widget:** a round accent button. The panel is a surface card, bot messages sit on paper and user messages on the accent, with no emoji suggestion chips (plain outlined chips instead).
- **About / Contact popups:** an editorial layout with a serif title and comfortable body text.
- **Error Boundary:** a simple centred message with the same type.

### 7. Photos

- **Optimise:** all existing photos are resized to a maximum of 1600 px wide and recompressed to about 300 KB or less (JPEG quality ~80). A small 400-px thumbnail is made for cards. Originals move to `_cleanup_backup/`.
- **Missing photos (owner's decision: source them now and keep them):**
  - For each of the 24 sites without a real photo, one freely licensed photo comes from Wikimedia Commons. Accepted licences: public domain, CC0, CC BY, CC BY-SA.
  - Each photo is optimised the same way and saved as `public/assets/images/<id>.jpg`.
  - Credits are recorded in `public/assets/images/credits.json`: `{ "<id>": { "author", "license", "sourceUrl" } }`.
  - The story panel cover shows a small credit line ("Photo: author · licence"), linked to the source, as the licences require.
  - Typographic covers remain the fallback for any image that fails to load.

## Verification

- The existing Playwright UI test (20 steps) must still pass unchanged, except for selector updates where class names change.
- Screenshot review of every screen at 1400×900 (desktop) and 390×844 (phone), in light and dark mode and in Hindi.
- No hard-coded colour values remain in component CSS (checked by search).
- No image over 400 KB is served.

## Calls made by Claude (owner may override)

- Phone bottom sheet uses tap-to-expand (half to full height) rather than drag gestures, to avoid adding gesture code.
- Indian-script Noto fonts load only when that language is selected, not up front, to keep first load fast.
- Map markers switch from the SVG files in `public/assets/markers/` to Leaflet `divIcon`s styled with CSS, so they follow the tokens and dark mode.
- Image optimisation runs once with Python Pillow from the backend venv. Output replaces the files in `public/assets/images/`, and originals go to `_cleanup_backup/`.
- The product name stays "CuPe-KG" (shown as the wordmark "CuPe·KG"). Renaming for the public launch is a separate decision.
- The class names used by the UI test are kept where possible, so the test changes as little as possible.

## Left to the builder

- Exact SVG icons (any consistent line-icon set drawn inline).
- Exact pattern used on typographic covers.
- Animation details within the motion tokens.

## Open questions for the owner

None. Photos: the owner chose to source and keep free-licensed photos (see section 7).
