# CuPe-KG Magazine UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every screen of the CuPe-KG frontend into one consistent editorial "magazine" design, and give all 35 sites a real, optimised, credited photo.

**Architecture:**
- One token file (`src/styles/tokens.css`) defines every colour, font, spacing step, radius, shadow and motion value, with light and dark sets. Every component CSS file is rewritten to use only these tokens.
- A shared `SiteCover` component renders a site's photo, or a typographic cover when the photo is missing or fails. Every place that shows a site image uses it.
- Photos come from Wikimedia Commons through a one-off Python script. A second script optimises all images and writes `credits.json`.

**Tech Stack:** React 18 (CRA), plain CSS, react-leaflet 4, i18next, Google Fonts (Fraunces, Inter, Noto), Python 3.12 + Pillow + requests (backend venv), playwright-core with installed Chrome for end-to-end checks.

**Spec:** `CupeKG/docs/superpowers/specs/2026-12-19-magazine-ui-redesign-design.md`

## Global Constraints

- No behaviour changes. Every existing flow in `e2e/uitest.js` keeps passing.
- No new frontend runtime dependencies. No Tailwind and no component library. `playwright-core` is the only new devDependency.
- Light tokens: paper `#FAF7F2`, surface `#FFFFFF`, ink `#1C1917`, ink-muted `#57534E`, rule `#E7E2D9`, accent `#B4441B`, accent-ink `#FFFFFF`.
- Dark tokens: paper `#14110F`, surface `#1F1B18`, ink `#F5F0E8`, ink-muted `#A8A29E`, rule `#2E2925`, accent `#E07A4F`.
- Category tokens: religious `#B4441B`, historical `#2F5D50`, cultural `#B8860B`, natural `#4D7C0F`, educational `#3B5B8C`.
- Fonts: display Fraunces, body Inter, plus per-script Noto. Type scale 12/14/16/18/22/28/36/48/64 px. Spacing 4/8/12/16/24/32/48/64. Radius 4 px (inputs, chips) and 12 px (cards, panels). Motion 150 ms (hover) and 250 ms (panels).
- No gradients except the photo-legibility scrim on covers. No `backdrop-filter`. No emoji used as icons.
- No served image over 400 KB. Main photos are at most 1600 px wide. Thumbnails are 400 px wide.
- Photo licences accepted: public domain, CC0, CC BY, CC BY-SA. Every sourced photo needs a credit entry and a visible credit line.
- The project is not a git repository. Where a task says "Checkpoint", run the e2e suite and keep going (no commit).

## Review Focus

1. **Long site names** (e.g. "Golden Temple (Harmandir Sahib)") on the story cover must wrap inside the panel, never overflow or clip. The test lives in Task 5.
2. **Non-Latin text in headlines:** switching to Hindi must render headings in a Noto Devanagari face, not a random system fallback. Test in Task 1.
3. **A photo that 404s or is a 0-byte or corrupt file** must show the typographic cover, never a broken-image icon. Test in Task 3.
4. **Phone width (390×844):** no horizontal scroll, the header fits and the story panel opens as a bottom sheet. Tests in Tasks 4 and 5.
5. **Dark mode:** every panel and modal must switch to the dark tokens, with no white surfaces left behind. Test in Task 8.

---

### Task 1: Tokens, fonts and the in-project e2e suite

**Files:**
- Create: `cupe-kg-frontend/src/styles/tokens.css`
- Create: `cupe-kg-frontend/src/utils/scriptFonts.js`
- Create: `cupe-kg-frontend/e2e/uitest.js` (copy of the current scratchpad suite, then extended)
- Modify: `cupe-kg-frontend/src/index.js` (import `tokens.css` first; drop `variables.css` import)
- Modify: `cupe-kg-frontend/public/index.html` (replace the Roboto link with Fraunces (opsz, 400–700, italic) and Inter (400–700), `display=swap`; remove the duplicate unpkg Leaflet CSS link, since `leaflet.css` is already imported in `Map.jsx`)
- Modify: `cupe-kg-frontend/src/i18n.js` (call `loadScriptFont` on `languageChanged`)
- Modify: `cupe-kg-frontend/package.json` (devDependency `playwright-core`; script `"e2e": "node e2e/uitest.js"`)
- Delete (move to `_cleanup_backup/`): `src/styles/variables.css` once no file imports it

**Interfaces:**
- Produces, CSS custom properties on `:root` (light) and `body.dark-theme` (dark):
  - Colour: `--paper --surface --ink --ink-muted --rule --accent --accent-ink`
  - Category: `--cat-religious --cat-historical --cat-cultural --cat-natural --cat-educational`
  - Fonts: `--font-display --font-body`
  - Type scale: `--fs-12 … --fs-64`
  - Spacing: `--sp-1 … --sp-8` (4…64)
  - Radius: `--radius-sm` (4 px), `--radius-md` (12 px)
  - Shadow: `--shadow-card --shadow-panel`
  - Motion: `--dur-fast` (150 ms), `--dur-panel` (250 ms), `--ease`
- Produces: `loadScriptFont(lang: string): void` in `src/utils/scriptFonts.js`. It injects a Google Fonts `<link>` for that language's Noto Sans and Noto Serif once, and sets `--font-script` on `:root`. `--font-display` and `--font-body` include `var(--font-script, )` before their generic fallback.
- Produces: e2e helper `expectCss(locator, prop, value)` in `e2e/uitest.js`. Later tasks add steps to this suite.

- [ ] **Step 1: Copy the suite.** Copy the current scratchpad `uitest.js` into `e2e/uitest.js`, install `playwright-core` as a devDependency, and run `npm run e2e`. Expected: `0 failing step(s)`.
- [ ] **Step 2: Add failing token and font steps** to the suite:
  - `tokens-light`: `getComputedStyle(document.body).backgroundColor === 'rgb(250, 247, 242)'`, and `document.fonts.check('16px Fraunces') && document.fonts.check('16px Inter')` after `document.fonts.ready`.
  - `fonts-hindi`: after switching to हिन्दी, the computed `font-family` of `.logo` contains `Noto`.
- [ ] **Step 3: Run `npm run e2e`.** Expected: those steps FAIL.
- [ ] **Step 4: Implement** `tokens.css`, the font links, `scriptFonts.js` and the `i18n.js` hook. Set the base styles in `tokens.css`: `body { background: var(--paper); color: var(--ink); font: var(--fs-16)/1.5 var(--font-body); }` and `h1–h4 { font-family: var(--font-display); }`. Under `@media (prefers-reduced-motion: reduce)`, set `--dur-fast` and `--dur-panel` to `0ms`. Language-to-script map: hi and mr to Devanagari; bn to Bengali; ta to Tamil; te to Telugu; gu to Gujarati; kn to Kannada; ml to Malayalam; pa to Gurmukhi.
- [ ] **Step 5: Run `npm run e2e`.** Expected: `0 failing step(s)`.

---

### Task 2: Site photos (sourcing, optimisation, credits)

**Files:**
- Create: `cupe-kg-backend/scripts/fetch_site_photos.py`
- Create: `cupe-kg-backend/scripts/optimize_images.py`
- Create: `cupe-kg-backend/scripts/check_images.py`
- Create: `cupe-kg-frontend/public/assets/images/credits.json`
- Create: `cupe-kg-frontend/public/assets/images/thumbs/<id>.jpg` (one per site)
- Modify: `cupe-kg-frontend/public/assets/images/<id>.jpg` (replaced by optimised versions; originals move to `_cleanup_backup/images-original/`)

**Interfaces:**
- Produces: `credits.json` with the shape `{ "<location id>": { "author": str, "license": str, "sourceUrl": str } }`. It has an entry for every photo sourced from Commons. The 11 photos that already exist have no entry.
- Produces: the file conventions `/assets/images/<id>.jpg` (≤1600 px wide, ≤400 KB) and `/assets/images/thumbs/<id>.jpg` (400 px wide).

- [ ] **Step 1: Write `check_images.py`.** It reads location ids from `GET http://localhost:5000/api/locations`. For every id it asserts:
  - `<id>.jpg` exists, is between 10 KB and 400 KB, and opens with Pillow at a width of 1600 px or less;
  - `thumbs/<id>.jpg` exists and is 400 px wide;
  - every key in `credits.json` is a real id with non-empty `author`, `license` and `sourceUrl`;
  - every `.jpg` under `public/assets/images/historical/` that is over 1 KB is also 400 KB or less.

  It prints the failures and exits with code 1 if there are any.
- [ ] **Step 2: Run** `venv\Scripts\python scripts\check_images.py`. Expected: FAIL, listing the 24 missing ids and the oversized files.
- [ ] **Step 3: Implement `fetch_site_photos.py`.**
  - For each id with no usable photo (missing, or under 10 KB), query the Commons API: `generator=search`, `gsrnamespace=6`, `gsrsearch="<site name> <city or state>"`, `prop=imageinfo`, `iiprop=url|extmetadata|size`, `iiurlwidth=1600`.
  - Keep the first result that is a landscape JPEG, at least 1200 px wide, with a `LicenseShortName` in the accepted list.
  - Download its `thumburl` to `<id>.jpg`, and record the author (from `Artist`, HTML stripped), the licence and the `descriptionurl` in `credits.json`.
  - Use the User-Agent `CuPe-KG-photo-fetch/1.0`, with no personal details.
  - Ids for which no candidate passes are listed at the end for manual choice.
- [ ] **Step 4: Review the photos by eye.** Open each downloaded photo. If a photo is clearly not the site, or is a poor image, re-run for that id with a more specific search string (a `--query <id>=<text>` CLI option).
- [ ] **Step 5: Implement `optimize_images.py`.**
  - Move originals to the backup folder.
  - Resize each main image to a width of 1600 px or less, and save it as progressive JPEG at quality 80 (step down to 70 if still over 400 KB).
  - Write a 400 px thumbnail.
  - Apply the same treatment to real images over 1 KB in `historical/`.
- [ ] **Step 6: Run `check_images.py`.** Expected: `all images OK`, exit code 0.

---

### Task 3: `SiteCover` component and image credits

**Files:**
- Create: `cupe-kg-frontend/src/components/SiteCover/SiteCover.jsx`
- Create: `cupe-kg-frontend/src/components/SiteCover/SiteCover.css`
- Create: `cupe-kg-frontend/src/utils/imageCredits.js`

**Interfaces:**
- Consumes: Task 1 tokens, Task 2 file conventions and `credits.json`.
- Produces: `<SiteCover location={loc} src={optionalUrl} size="hero" | "card" | "thumb" showCredit={bool} className />`.
  - The default `src` is `/assets/images/<id>.jpg` (hero) or `/assets/images/thumbs/<id>.jpg` (card and thumb).
  - It renders `.site-cover.site-cover--photo` with an `<img>`.
  - On `onError`, or when `naturalWidth < 50` on load, it switches to `.site-cover.site-cover--typographic`: a category-colour background, a CSS line pattern, the site name in `--font-display` and the period below it.
  - With `showCredit` and a credit available, it renders `<a class="site-cover__credit">Photo: {author} · {license}</a>`, linked to `sourceUrl`.
- Produces: `useImageCredit(id: string): { author, license, sourceUrl } | null` in `imageCredits.js`. It fetches `credits.json` once per page load.

- [ ] **Step 1: Add the failing e2e step `cover-fallback`.**
  - Before opening Taj Mahal, run `page.route('**/assets/images/taj-mahal.jpg', r => r.fulfill({ status: 404 }))`.
  - Open the site and assert that `.info-panel .site-cover--typographic` is visible, its text contains `Taj Mahal`, and `.info-panel img` count is 0 or it is hidden.
  - Remove the route afterwards.
- [ ] **Step 2: Add the failing e2e step `cover-credit`.** Open a site that has a `credits.json` entry (read the file in the test to pick one), and assert that `.site-cover__credit` has text starting with `Photo:` and an `href` that starts with `https://commons.wikimedia.org`.
- [ ] **Step 3: Run `npm run e2e`.** Expected: both steps FAIL.
- [ ] **Step 4: Implement** `SiteCover` and `useImageCredit`. On the hero size, the photo carries a bottom scrim (`linear-gradient(transparent, rgba(0,0,0,.65))`), the only gradient allowed.
- [ ] **Step 5: Wire it in.** In `InfoPanel.jsx`, replace the current `<img>` and its fallback state (`imageSrc`, `imageError`, `handleImageError`) with `<SiteCover location={selectedLocation} size="hero" showCredit />`. Leave the rest of the panel unchanged; Task 5 restyles it.
- [ ] **Step 6: Run `npm run e2e`.** Expected: `0 failing step(s)`.

---

### Task 4: Map, markers and header (incl. phones)

**Files:**
- Modify: `src/components/Map/Map.jsx`, `src/components/Map/Map.css`
- Modify: `src/components/LocationMarker/LocationMarker.jsx`, `LocationMarker.css`
- Modify: `src/components/RouteVisualizer/RouteVisualizer.jsx`, `RouteVisualizer.css`
- Modify: `src/components/Header/Header.jsx`, `Header.css`
- Modify: `src/components/LanguageSwitcher/LanguageSwitcher.jsx`, `LanguageSwitcher.css`
- Modify: `src/components/ErrorBoundary/ErrorBoundary.jsx` (inline-styled message using tokens)

**Interfaces:**
- Consumes: Task 1 tokens.
- Produces: the marker DOM `div.site-pin.site-pin--<category>` (`.is-selected` when selected), still inside `.leaflet-marker-icon`, so the existing e2e marker count works.
- Produces: header class names kept: `.btn-primary`, `.btn-ghost`, `.btn-graph`, `.btn-ghost-alt`, `.theme-toggle`, `.search-input`, `.language-switcher-button`, `.language-option`, `.nav-link`, `.about-popup`, `.close-popup-btn`.

- [ ] **Step 1: Add failing e2e steps.**
  - `map-style`: the first `.leaflet-tile-pane` has a computed `filter` that is not `none`, and `.site-pin` count is 35.
  - `header-style`: `.btn-primary` background is `rgb(180, 68, 27)`, and `.logo` font-family contains `Fraunces`.
  - `phone-header`: in a new 390×844 context, `document.documentElement.scrollWidth <= 390`, and `.btn-ghost-alt` is hidden while `.menu-toggle` is visible.
- [ ] **Step 2: Run `npm run e2e`.** Expected: the new steps FAIL.
- [ ] **Step 3: Implement the map and markers.**
  - Tile filter: light `saturate(.55) sepia(.12) brightness(1.03)`; dark `invert(.92) hue-rotate(180deg) saturate(.4) brightness(.85)`, set on `.leaflet-tile-pane` via `body.dark-theme`.
  - `LocationMarker`: replace the SVG pin with a 14 px circle in `var(--cat-<category>)` with a 2 px white ring; selected is 20 px with a 3 px accent ring. Drop the `L.Icon.Default` override and the unpkg URLs. Drop the `console.log`.
  - Restyle the tooltip in tokens.
  - Route line: `color: var(--accent)` read with `getComputedStyle`, weight 3, `dashArray '6 8'`.
- [ ] **Step 4: Implement the header.** Follow spec §3. Below 768 px, the action buttons (Nearby, Graph, Cultural AI, Create Route) move into the `.nav-menu` drawer and search collapses to an icon button that expands. Restyle the About and Contact popups to the editorial layout (§6).
- [ ] **Step 5: Run `npm run e2e`.** Expected: `0 failing step(s)`. Checkpoint.

---

### Task 5: Story panel (InfoPanel)

**Files:**
- Modify: `src/components/InfoPanel/InfoPanel.jsx`, `InfoPanel.css`

**Interfaces:**
- Consumes: `SiteCover` (`size="hero" showCredit`), tokens.
- Produces: classes kept: `.info-panel`, `.open`, `.close-button`, `.location-title`, `.tab-button`, `.panel-content`, `.explore-more-btn`, `.ci-trigger-btn`. Added: `.info-panel--sheet-full` (phone, expanded) and `.sheet-handle` (phone tap target).

- [ ] **Step 1: Add failing e2e steps.**
  - `story-panel`: after opening Taj Mahal, the `.info-panel .location-title` font-family contains `Fraunces`, the `.info-panel .site-cover` height is at least 40% of the panel height, and `.panel-content p:first-of-type::first-letter` has a computed `float` of `left` (read via `getComputedStyle(el, '::first-letter')`).
  - `long-title`: open `golden-temple`, and assert that `.location-title`'s `scrollWidth <= clientWidth` and that its bounding box sits fully inside `.info-panel`'s.
  - `phone-sheet`: at 390×844, open a site and assert that `.info-panel`'s bounding top is at least 40% of the viewport height (half sheet). Click `.sheet-handle`, then assert the top is at most 10% of the viewport height.
- [ ] **Step 2: Run `npm run e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement spec §4.**
  - The cover is `SiteCover`, with the kicker, title and meta overlaid in white.
  - Text tabs with an accent underline.
  - History body at 18 px, `max-width: 65ch`, line-height 1.6, with a drop cap (Fraunces, about 3 lines tall).
  - Period and dynasty fact box with hairline rules.
  - Culture facts as a numbered list.
  - Legends as pull-quotes (Fraunces italic `--fs-22`).
  - Footer buttons.
  - Width 440 px. Below 768 px it becomes a bottom sheet at 50% height, and `.sheet-handle` toggles `.info-panel--sheet-full`.
  - Remove the inline `style={{ zIndex: 999 }}`, the `console.log` and the now-unused image state.
- [ ] **Step 4: Run `npm run e2e`.** Expected: `0 failing step(s)`. Checkpoint.

---

### Task 6: Modals (Cultural Intelligence, Route Preferences)

**Files:**
- Modify: `src/components/CulturalIntelligence/CulturalIntelligence.jsx`, `CulturalIntelligence.css`
- Modify: `src/components/RoutePreferences/RoutePreferences.jsx`, `RoutePreferences.css`

**Interfaces:**
- Consumes: `SiteCover` (`size="hero"`), tokens.
- Produces: classes kept: `.cultural-intelligence-overlay`, `.close-btn`, `.route-preferences-modal`, `.interest-btn`, `.selected`, `.create-route-btn`, `.cancel-btn`.

- [ ] **Step 1: Add failing e2e step `modals-style`.**
  - Open Cultural AI from the header and assert:
    - the modal's computed `background-image` is `none`;
    - its text contains no character matching `/\p{Extended_Pictographic}/u`;
    - its `h1`/`h2` font-family contains `Fraunces`.
  - Close it, open Create Route, select an interest and assert that `.interest-btn.selected` has a background of `rgb(180, 68, 27)`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement spec §6.**
  - Cultural Intelligence is a feature-article layout: a `SiteCover` hero, a Fraunces headline, and the five existing tabs shown as a left table of contents at 1024 px and up, or as top text tabs below that. Emoji are replaced by inline SVG icons or removed. The "Route Connection" meter is restyled in tokens.
  - Route Preferences: outlined chips, serif section headings and the accent primary button.
- [ ] **Step 4: Run `npm run e2e`.** Expected: `0 failing step(s)`. Checkpoint.

---

### Task 7: Timeline, Historical View, Nearby, Graph, Chat

**Files:**
- Modify: `src/components/Timeline/Timeline.jsx`, `Timeline.css`
- Modify: `src/components/HistoricalView/HistoricalView.jsx`, `HistoricalView.css`
- Modify: `src/components/NearbyPlaces/NearbyPlaces.jsx`, `NearbyPlaces.css`
- Modify: `src/components/GraphVisualization/GraphVisualization.jsx`, `GraphVisualization.css`
- Modify: `src/components/ChatInterface/ChatInterface.jsx`, `ChatInterface.css`, `MessageGroup.jsx`, `MessageGroup.css`

**Interfaces:**
- Consumes: `SiteCover` (`size="hero"` in HistoricalView, `size="thumb"` in NearbyPlaces), tokens. The graph canvas reads its colours from tokens via `getComputedStyle(document.body).getPropertyValue('--cat-…')`.
- Produces: classes kept: `.timeline-header`, `.timeline-period`, `.period-label`, `.close-historical`, `.close-graph`, `.chat-toggle`, `.chat-input`, `.chat-messages`, and the nearby item selector `[class*="nearby"] [class*="place"]`.

- [ ] **Step 1: Add failing e2e step `secondary-screens`.**
  - The `.period-label` font-family contains `Fraunces`.
  - In the historical view, the image area contains a `.site-cover`.
  - The nearby list items each contain a `.site-cover`.
  - The graph overlay's computed `background-image` is `none`.
  - With the chat open, `.chat-messages` text has no `/\p{Extended_Pictographic}/u` match, and `.chat-toggle` has a background of `rgb(180, 68, 27)`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement spec §6** for these five components:
  - Timeline: era chapter headings, a hairline rule and category dots. Each site in an expanded period shows a 40 px `SiteCover size="thumb"` beside its name.
  - HistoricalView: a dark gallery layout using `SiteCover` with the historical image path as `src`, falling back to the typographic cover. This replaces the manual `onError` chain.
  - Nearby: cards with thumbnails.
  - Graph: dark paper background and token node colours.
  - Chat: accent button, surface panel and plain outlined suggestion chips (remove `💫` and other emoji).
- [ ] **Step 4: Run `npm run e2e`.** Expected: `0 failing step(s)`. Checkpoint.

---

### Task 8: Consistency sweep, dark mode and final verification

**Files:**
- Create: `cupe-kg-frontend/scripts/check-no-hardcoded-colors.js`
- Modify: any component CSS still flagged by the check

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write `check-no-hardcoded-colors.js`.** It scans `src/components/**/*.css` and `src/App.css` (if present) for `#[0-9a-fA-F]{3,8}\b`, `rgb\(`, `rgba\(`, `hsl\(`, `linear-gradient` (allowed only in `SiteCover.css`) and `backdrop-filter`. It prints `file:line` for each hit and exits with code 1 if there are any. `tokens.css` is excluded.
- [ ] **Step 2: Add failing e2e step `dark-everywhere`.**
  - Toggle dark mode.
  - Assert the body background is `rgb(20, 17, 15)`.
  - Then open, in turn, the story panel, Cultural AI, Create Route, the timeline, Nearby and the chat. For each, assert that the main container's computed `background-color` is neither `rgb(255, 255, 255)` nor `rgb(250, 247, 242)`.
- [ ] **Step 3: Run both checks.** `node scripts/check-no-hardcoded-colors.js` and `npm run e2e`. Expected: both FAIL until the remaining files are fixed.
- [ ] **Step 4: Fix every hit and every dark-mode miss.**
- [ ] **Step 5: Run all three checks.** `node scripts/check-no-hardcoded-colors.js` must print `no hard-coded colours`; `npm run e2e` must print `0 failing step(s)`; `venv\Scripts\python scripts\check_images.py` must print `all images OK`.
- [ ] **Step 6: Screenshot review.** Take screenshots of every screen at 1400×900 and 390×844, in light, dark and Hindi, into the scratchpad. View each one and fix anything that clips, overlaps or is unreadable, then re-run Step 5.
