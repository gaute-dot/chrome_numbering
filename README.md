# Docs Heading Numbering (Chrome extension)

Multi-level heading numbering for Google Docs, kept up to date with one click,
a keyboard shortcut, or automatically while editing.

```
Chapter 1 – Introduction        ← Heading 2
1.1 Background                  ← Heading 3
1.2 Scope                       ← Heading 3
1.2.1 Limitations               ← Heading 4
Chapter 2 – Method              ← Heading 2 (new main number)
2.1 Data                        ← Heading 3 (restarts under 2)
```

## Features

- **Hierarchical numbering across paragraphs and heading styles.** By default
  Heading 2 → `1`, Heading 3 → `1.1`, Heading 4 → `1.1.1`. Each new Heading 2
  starts the next main number and restarts the sub-levels.
- **Configurable levels.** Choose which heading style is the top level
  (Heading 1–6) and how many levels are numbered. Optionally restart numbering
  at each heading above the top level (e.g. per Heading 1 "Part").
- **Custom prefix per level.** Templates such as `Chapter {n} – `,
  `Kapittel {n}: `, `{n}. ` or `Section {#} `.
  - `{n}` = full number (`2.1.3`)
  - `{#}` = the level's own number (`3`)
- **Counting style per level.** Numbers (`1`), zero-padded (`01`), letters
  (`A`, `a`) or Roman numerals (`I`, `i`), e.g. `Part II`, `2.1.c`.
- **Appendices.** Choose in the panel where the appendices start. From there
  the top level counts `Appendix A`, `Appendix B`, sections become `A.1`, and
  figures and tables are numbered per appendix (`Figure A.1`). Appendices are
  numbered even when they come after the stop heading (e.g. after
  "References"). The prefix (`Appendix {n} – `) is set in the settings.
- **Left aligned.** Numbered headings are set to left alignment with no indent,
  matching body text. Google Docs' own bullet numbering is removed from those
  headings, so numbers don't appear twice. Both can be switched off.
- **Safe re-runs.** Every number the extension writes is marked with a hidden
  Docs *named range*, so it updates only its own numbers and never the title
  text. Running it again on an up-to-date document changes nothing.
- **Updates three ways:**
  1. the **Renumber now** button, in the **Numbering ▾** button next to the
     Docs menu bar or in the toolbar popup,
  2. the keyboard shortcut **Alt+Shift+N** (change it at
     `chrome://extensions/shortcuts`),
  3. the optional **auto mode**, which renumbers a few seconds after typing
     stops. It only acts in documents that were numbered once with
     **Renumber now**, and can be paused per document with
     **Auto-update this document**.
- **Choose the numbered part of a document.** In the popup, pick a
  **Start numbering at** heading (default: beginning of the document) and a
  **Stop numbering at** heading (default: end of the document, no limit). The
  stop heading and everything after it are not numbered. This keeps front
  matter (title page, contents) and back matter (references, appendices)
  unnumbered, even when they use the same heading styles.
- **Skip single headings** inside the numbered part, e.g. "Acknowledgements".
- The start, stop and skip choices are saved **inside the document** as hidden
  markers. They follow the heading when text is edited or moved, apply to
  everyone using the extension on that document, and don't affect other
  documents.
- **Figure and table captions.** A paragraph that starts with `Figure:` or
  `Table:` (also `Figur:`/`Tabell:`; the labels can be changed in Settings)
  gets a number: `Figure: Map` → `Figure 3: Map`. Choose in Settings whether
  numbers run **through the whole document** (Figure 1, 2, 3) or **restart in
  each chapter** (Figure 2.1, 2.2). Captions follow the same start, stop and
  skip choices as headings.
- **Cross-references.** Type `[[Title]]` anywhere, e.g. `see chapter [[Method]]`
  or `Figure [[Map of the area]]`. It becomes the current number (`see chapter
  2`) and is kept up to date when numbers change. References to skipped or
  deleted items show `??` and are listed in the popup.
- **Remove all numbers.** Takes out all heading and caption numbers, turns
  references back into `[[…]]` placeholders, and switches numbering off for
  that document (auto mode included). **Renumber now** switches it on again
  and restores everything.
- Works in **every Google Doc** opened in Chrome, including documents that use
  tabs (each tab is numbered on its own).

## One-time setup

Follow **[SETUP.md](SETUP.md)**, a click-by-click guide (about 15 minutes, no
terminal needed):

- **A.** Download the extension and load it in Chrome.
- **B.** Create a Google Cloud project, turn on the Google Docs API, and create
  a Chrome extension Client ID.
- **C.** Paste the Client ID into `manifest.json`, then test it.

The extension ID is fixed (`afjkeanddgkhbmdoohfmmgdgdbhefbkc`) on every
computer. A **Setup** page opens after installation; it shows the ID with a
Copy button and has a **Test sign-in** button that names the step to recheck
if something is wrong.

## Publishing in the Chrome Web Store

Follow **[PUBLISHING.md](PUBLISHING.md)**, a click-by-click guide covering:
developer registration, trader declaration, first upload, the store listing
(texts in [`store/listing.md`](store/listing.md), images in `store/` and
`icons/`), private publishing to the company domain, and automatic updates.

After setup, publishing a **GitHub release** (tag like `v1.4.0`) runs
[`.github/workflows/release.yml`](.github/workflows/release.yml). It tests,
builds the store ZIP (`scripts/build-store.mjs`), attaches it to the release,
uploads it and submits it for review (`scripts/cws-publish.mjs`). Chrome then
updates everyone's copy after approval.

**Trader or non-trader:** the EU Digital Services Act requires every Chrome
Web Store developer to declare this. An extension published by or for a
company counts as published for business purposes, so **Trader** with the
company's details is the fitting choice. The verified details are shown on
the store page, which only people in the company domain can see when the
extension is published privately. A group publisher keeps personal details
out of view. This is not legal advice; the company can confirm it.

Privacy policy: [PRIVACY.md](PRIVACY.md).

## Usage

1. Format headings with the normal Docs styles (Heading 2, Heading 3, …).
   Type only the title. The extension adds the numbers.
2. Click **Numbering ▾** (next to the Docs menus, or the toolbar icon) →
   **Renumber now**, or press **Alt+Shift+N**. Optionally turn on
   **Auto mode** in the same panel.
3. Change levels, prefixes and formatting under **Settings** (link in the
   popup, or right-click the icon → *Options*).
4. To number only part of the document, use **Numbered part of this
   document** in the popup. Choose the start and stop headings, tick any
   headings or captions to skip, then click **Save and renumber**.
5. Captions: write `Figure: Caption text` or `Table: Caption text` on its own
   line (any paragraph style except headings).
6. References: write `[[exact heading or caption text]]`, without its number.
   Upper/lower case and extra spaces don't matter.

Notes:
- Empty headings are not numbered.
- A heading at a lower level that appears before any higher-level heading gets
  `0` for the missing level, e.g. `0.1`.
- If a heading is changed back to normal text, its number is removed on the
  next run.
- Prefix templates that were used earlier are still recognised. After a change
  such as `Chapter {n} – ` → `Kapittel {n}: `, the next run replaces the old
  prefixes.
- Copy-pasted headings keep their old number as plain text. The extension
  recognises it and replaces it, as long as the template has some fixed text,
  such as `Chapter` or a dot, or the heading is below the top level (`1.2`).
  A bare `{n} ` at the top level is never stripped, so a title like
  "2024 Results" stays intact.

## Auto mode: how it works and its limits

Auto mode leaves new and untouched documents alone. It starts in a document
only after that document has been numbered once with **Renumber now** (or the
shortcut). To stop it in one document, untick **Auto-update this document** in
the Numbering panel; the choice is saved in the document itself, so it applies
for everyone who uses the extension on that document. **Remove all numbers**
also stops it there until **Renumber now** is used again.

Google Docs gives extensions no "document changed" event. When auto mode is
on, a small content script on Docs pages notices typing, pasting and clicking,
but reads no document content. After the configured pause (default 3 s), the
background worker fetches the document through the API and writes changes only
if a number or alignment is actually wrong.

- Each automatic fix is a normal edit: it appears in **Undo** and in
  **version history**. Pressing Undo right after an auto-fix can undo the
  number update, and auto mode will apply it again after the next pause.
- The cursor stays where it is in normal use. If two edits land at exactly the
  same moment, the extension re-reads the document and retries.
- Auto mode never shows sign-in prompts. If the sign-in has expired, the
  toolbar icon shows a red **!**. Click **Renumber now** once to sign in again.

## Not covered

- **Table of contents:** Docs doesn't refresh it through the API. Click the
  refresh icon on the table of contents after renumbering.
- Headers, footers and footnotes are not numbered.
- Firefox and other Chromium browsers (Edge, Brave) are not supported as-is,
  because `chrome.identity.getAuthToken` exists only in Google Chrome.

## Disclaimer

Docs Heading Numbering is experimental software, provided "as is" without warranty of any kind. It edits your documents directly through the Google Docs API. Check the result, and use Google Docs' version history (File → Version history) to undo changes if needed. Use is at your own discretion and risk. The developer accepts no responsibility for lost or changed content, or any other damage resulting from its use.

**Ansvarsfraskrivelse.** Docs Heading Numbering er eksperimentell programvare som leveres «som den er», uten noen form for garanti. Den endrer dokumentene dine direkte via Google Docs API. Kontroller resultatet, og bruk versjonsloggen i Google Dokumenter (Fil → Versjonslogg) for å angre endringer ved behov. Bruk skjer etter eget skjønn og på egen risiko. Utvikleren tar ikke ansvar for tapt eller endret innhold eller annen skade som følge av bruken.

## Support

The extension is free. If it saves you time, you can
[buy the developer a coffee](https://buymeacoffee.com/gautebiversen). The extension itself only opens
this page when the link is clicked; nothing is sent from it.

## Project layout

| Path | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3), OAuth client ID, shortcut |
| `src/numbering.js` | Pure numbering logic: Docs document → batchUpdate requests |
| `src/background.js` | Service worker: auth, API calls, auto-mode debounce, shortcut |
| `src/docsApi.js` | Google Docs API client (`chrome.identity` OAuth) |
| `src/settings.js` | Settings defaults and storage (`chrome.storage.sync`) |
| `src/content.js` | **Numbering ▾** button and panel on Docs pages; activity detector for auto mode |
| `src/popup.*`, `src/options.*`, `src/ui.css` | Toolbar popup and settings page |
| `src/setup.*` | Setup page: extension ID, sign-in and API test |
| `SETUP.md` | Click-by-click setup guide |
| `PUBLISHING.md`, `PRIVACY.md`, `store/` | Chrome Web Store guide, privacy policy, listing texts and images |
| `store-config.json` | Store Client ID, extension ID and publisher ID (not secret) |
| `scripts/build-store.mjs`, `scripts/zip.mjs` | Builds the store ZIP |
| `scripts/cws-publish.mjs`, `.github/workflows/release.yml` | Automatic upload to the Chrome Web Store |
| `icons/` | Extension icons (`icon.svg` is the source) |
| `test/*.test.js`, `test/sim.js` | Unit tests and a small document simulator (`npm test`, Node 18+) |

## Development

```bash
npm test
```

After code changes, click **Reload** on the extension at `chrome://extensions`.
Debug the service worker from the extension card's **service worker** link.
