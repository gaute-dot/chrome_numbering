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
- **Left aligned.** Numbered headings are set to left alignment with no indent,
  matching body text. Google Docs' own bullet numbering is removed from those
  headings, so numbers don't appear twice. Both can be switched off.
- **Safe re-runs.** Every number the extension writes is marked with a hidden
  Docs *named range*, so it updates only its own numbers and never the title
  text. Running it again on an up-to-date document changes nothing.
- **Updates three ways:**
  1. the **Renumber now** button in the toolbar popup,
  2. the keyboard shortcut **Alt+Shift+N** (change it at
     `chrome://extensions/shortcuts`),
  3. the optional **auto mode**, which renumbers a few seconds after typing
     stops.
- Works in **every Google Doc** opened in Chrome, including documents that use
  tabs (each tab is numbered on its own).

## One-time setup

The extension uses the official Google Docs API. It needs its own OAuth client
ID, which takes about 10 minutes to set up in Google Cloud.

### 1. Load the extension and note its ID

1. Download or clone this repository to a permanent folder.
2. *(Recommended)* Make the extension ID permanent, so it stays the same if
   the folder moves or the extension is installed on another computer:
   ```bash
   npm run make-key
   ```
   Paste the printed `"key": "…"` line into `manifest.json` at the top level.
   Keep the generated `key.pem` private. It is ignored by git.
3. Open `chrome://extensions`, switch on **Developer mode**, click
   **Load unpacked** and select the repository folder.
4. Copy the **ID** shown on the extension card (32 letters).

### 2. Create the Google Cloud OAuth client

Sign in to <https://console.cloud.google.com> with the Workspace account.

1. **Create a project**, e.g. "Docs Heading Numbering".
2. **APIs & Services → Library** → search for **Google Docs API** → **Enable**.
3. **APIs & Services → OAuth consent screen** (or **Google Auth Platform →
   Branding / Audience**):
   - User type / Audience: **Internal**. Only users in the Workspace domain
     can sign in, and Google doesn't need to verify the app.
   - App name and support email: anything suitable.
   - **Data access / Scopes:** add `https://www.googleapis.com/auth/documents`.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Chrome extension**.
   - Item ID: the extension ID from step 1.4.
5. Copy the generated **Client ID** (`…apps.googleusercontent.com`).

### 3. Put the client ID into the extension

In `manifest.json`, replace the placeholder:

```json
"oauth2": {
  "client_id": "1234567890-abc123.apps.googleusercontent.com",
  ...
}
```

Then click **Reload** on the extension card at `chrome://extensions`.
Reload any Google Docs tabs that were already open.

### 4. First run

Open a Google Doc, click the extension icon, then **Renumber now**. Chrome asks
once for permission to edit Google Docs. Chrome must be signed in with the
Workspace account. If several accounts are used in Chrome, the extension uses
the account of the current Chrome profile.

## Usage

1. Format headings with the normal Docs styles (Heading 2, Heading 3, …).
   Type only the title. The extension adds the numbers.
2. Click **Renumber now**, press **Alt+Shift+N**, or turn on
   **Auto-renumber while editing** in the popup.
3. Change levels, prefixes and formatting under **Settings** (link in the
   popup, or right-click the icon → *Options*).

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

## Project layout

| Path | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3), OAuth client ID, shortcut |
| `src/numbering.js` | Pure numbering logic: Docs document → batchUpdate requests |
| `src/background.js` | Service worker: auth, API calls, auto-mode debounce, shortcut |
| `src/docsApi.js` | Google Docs API client (`chrome.identity` OAuth) |
| `src/settings.js` | Settings defaults and storage (`chrome.storage.sync`) |
| `src/content.js` | Activity detector on Docs pages (auto mode only) |
| `src/popup.*`, `src/options.*`, `src/ui.css` | Toolbar popup and settings page |
| `test/numbering.test.js` | Unit tests (`npm test`, Node 18+) |
| `tools/make-key.js` | Generates a fixed extension key/ID |

## Development

```bash
npm test
```

After code changes, click **Reload** on the extension at `chrome://extensions`.
Debug the service worker from the extension card's **service worker** link.
