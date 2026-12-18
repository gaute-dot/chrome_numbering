# Setup guide, click by click

Total time: about 15 minutes, done once. No terminal or programming needed.

You need:
- **Google Chrome**, signed in with your **work (Google Workspace) account**:
  profile picture at the top right of Chrome → the work account is shown.
- The same work account in Google Cloud (part B).

The extension ID is always:

```
afjkeanddgkhbmdoohfmmgdgdbhefbkc
```

---

## Part A: Install the extension in Chrome (3 min)

**A1. Download the files**
1. Open
   <https://github.com/gaute-dot/chrome_numbering/tree/unleashed/vibrant-cray-obof2t>
2. Click the green **Code** button.
3. Click **Download ZIP**.

**A2. Unzip to a permanent place**
- **Mac:** open **Downloads** in Finder and double-click the ZIP file. Drag
  the new folder into **Documents**.
- **Windows:** open **Downloads**, right-click the ZIP file → **Extract All…**
  → **Browse…** → choose **Documents** → **Extract**.

Don't delete or move this folder later. Chrome loads the extension from it.

**A3. Load it in Chrome**
1. In the Chrome address bar, type `chrome://extensions` and press Enter.
2. At the top right, switch **Developer mode** on.
3. At the top left, click **Load unpacked**.
4. Open **Documents** and select the extension folder.
   It is the folder that directly contains `manifest.json`. If the folder only
   contains one more folder with the same name, open that inner folder first.
5. Click **Select** (Mac) or **Select Folder** (Windows).

A card named **Docs Heading Numbering** appears, and a **Setup** tab opens
automatically. Keep that tab open: it is used in step B5 and part C.

**A4. Pin the icon** (recommended)
Click the puzzle icon 🧩 at the top right of Chrome → click the pin 📌 next
to **Docs Heading Numbering**.

---

## Part B: Google Cloud (10 min)

Every link below opens the right page directly. If Google asks to choose an
account, choose the **work account**.

**B1. Create a project**
1. Open <https://console.cloud.google.com/projectcreate>
2. **Project name:** `Docs Heading Numbering`
3. **Organization:** leave it as your company's domain (not "No organization").
4. Click **Create**.
5. Wait about 20 seconds. In the notification at the top right, click
   **Select project**.
   *Check:* the project picker at the top left of the page shows
   **Docs Heading Numbering**. Every following step must be done with this
   project selected.

**B2. Turn on the Google Docs API**
1. Open <https://console.cloud.google.com/apis/library/docs.googleapis.com>
2. Click the blue **Enable** button.
   *Check:* the page now shows **API Enabled** or a **Manage** button.

**B3. Set up the sign-in screen**
1. Open <https://console.cloud.google.com/auth/overview>
2. Click **Get started**.
3. **App information**
   - **App name:** `Docs Heading Numbering`
   - **User support email:** choose your email from the list.
   - Click **Next**.
4. **Audience:** select **Internal** → **Next**.
   (If **Internal** can't be selected, see *Troubleshooting*.)
5. **Contact information:** type your email → **Next**.
6. **Finish:** tick the box agreeing to the Google API Services User Data
   Policy → **Continue**.
7. Click **Create**.

**B4. Allow the app to edit Google Docs**
1. Open <https://console.cloud.google.com/auth/scopes>
2. Click **Add or remove scopes**. A panel opens on the right.
3. Scroll to the bottom of the panel to **Manually add scopes**, and paste:
   ```
   https://www.googleapis.com/auth/documents
   ```
4. Click **Add to table**.
5. Click **Update** at the bottom of the panel.
6. Click **Save** at the bottom of the page.

**B5. Create the Client ID**
1. Open <https://console.cloud.google.com/auth/clients>
2. Click **+ Create client**.
3. **Application type:** choose **Chrome extension**.
4. **Name:** `Docs Heading Numbering`
5. **Item ID:** paste the extension ID. Use the **Copy** button on the Setup
   tab, or copy it from here:
   ```
   afjkeanddgkhbmdoohfmmgdgdbhefbkc
   ```
6. Click **Create**.
7. A window shows the **Client ID**, a long value ending in
   `.apps.googleusercontent.com`. Click the copy icon next to it.
   You can always find it again at <https://console.cloud.google.com/auth/clients>
   by clicking the client's name.

---

## Part C: Put the Client ID into the extension (2 min)

**C1. Open `manifest.json` in a plain text editor**
- **Mac:** in Finder, open the extension folder → right-click `manifest.json`
  → **Open With** → **TextEdit**.
- **Windows:** open the extension folder → right-click `manifest.json` →
  **Open with** → **Notepad**.

**C2. Replace the placeholder**
1. Find this line, about line 16:
   ```
   "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
   ```
2. Select only the text **between the quotes**:
   `YOUR_CLIENT_ID.apps.googleusercontent.com`
3. Paste the Client ID copied in B5. The line should now look like this, with
   your own numbers:
   ```
   "client_id": "123456789012-abcdefg1234567.apps.googleusercontent.com",
   ```
   Keep both quote marks and the comma at the end.
4. Save: **⌘ S** (Mac) or **Ctrl + S** (Windows), then close the editor.

**C3. Reload the extension**
1. Go to `chrome://extensions`.
2. On the **Docs Heading Numbering** card, click the circular reload arrow ⟳.
   If a red **Errors** button appears, see *Troubleshooting*.

**C4. Test**
1. Click the extension icon → **Setup / test**. If the old Setup tab is still
   open, refresh it with **F5** or **⌘ R** first.
2. Step 2 on the page should show **✔ Client ID set**.
3. Click **Test sign-in**.
4. A Google window opens. Choose the work account → **Allow**.
5. The page should show three green ticks, ending with **All set**.

---

## Using it

1. Open (or reload) a Google Doc.
2. Format headings with **Heading 2**, **Heading 3**, **Heading 4** and type
   only the title.
3. Click **Numbering ▾** at the right end of the Docs menu bar (or the
   extension icon) → **Renumber now**, or press **Alt+Shift+N**. If the
   button is not at the menu bar, it sits in the bottom-right corner.
4. Optional: tick **Auto mode** in the same panel. It only updates documents
   that were numbered once with **Renumber now**. Untick **Auto-update this
   document** to pause it for one document.
5. Change the prefix text (e.g. `Chapter {n} – `) and levels under
   **Settings** in the popup.
6. To leave out the title page, contents or references, use **Numbered part
   of this document** in the popup:
   1. **Start numbering at:** choose the first heading to number, e.g.
      "Introduction".
   2. **Stop numbering at:** choose the first heading **not** to number, e.g.
      "References". Leave it on **End of document** to number to the end.
   3. Optional: open **Skip single headings** and tick headings that should
      stay unnumbered, e.g. "Acknowledgements".
   4. Click **Save and renumber**.

7. **Figure and table captions:** on its own line, write `Figure:` or
   `Table:` followed by the caption, e.g. `Figure: Map of the area`. The
   extension turns it into `Figure 1: Map of the area`. Under **Settings →
   Figure and table captions**, choose **Through the whole document** or
   **Restart in each chapter**.
8. **Cross-references:** in the text, write the heading or caption text in
   double square brackets, e.g. `see chapter [[Method]]` or
   `as shown in Figure [[Map of the area]]`. After renumbering it reads
   `see chapter 2` and stays correct when chapters move. If the popup shows
   ⚠ under the result, a reference points to something that is skipped,
   deleted or misspelled.
9. **Remove all numbers:** click **Remove all numbers** in the popup, then
   **OK**. Numbering stays off for that document until **Renumber now** is
   clicked.

## Updating to a new version

1. Download the new ZIP as in step A1, and unzip it.
2. Copy your own `manifest.json` line with the Client ID: open the **old**
   `manifest.json`, copy the `"client_id": "…",` line, and paste it over the
   same line in the **new** `manifest.json`. Save.
3. Replace the contents of the old extension folder with the new files. Keep
   the same folder, so Chrome finds it.
4. Go to `chrome://extensions` and click the reload arrow ⟳ on the card.

---

## Troubleshooting

| What is shown | What to do |
| --- | --- |
| **Internal** can't be selected in B3 | The project isn't under your company's organization, or the account isn't a Workspace account. Delete the project and do B1 again with **Organization** set to the company domain, signed in with the work account. If the company has no Google Workspace, choose **External** in B3. Then open <https://console.cloud.google.com/auth/audience>, click **+ Add users** under **Test users**, and add your email. With External, the sign-in may need to be approved again about once a week. |
| Red **Errors** button after C3, or the card says the manifest is invalid | `manifest.json` was damaged while editing. A quote mark or the comma was removed, or TextEdit changed `"` into curly quotes `“ ”`. Open the file again and fix the line so it looks exactly like the example in C2. |
| Test: **Chrome itself is not signed in** | Click the profile picture at the top right of Chrome → **Turn on sync…** (or sign in) with the work account. |
| Test: **Google does not accept the Client ID** / `bad client id` | In B5, **Application type** must be **Chrome extension**, and **Item ID** must be exactly `afjkeanddgkhbmdoohfmmgdgdbhefbkc`. Then check that the whole Client ID was pasted in C2, then do C3 again. |
| Test: **Google Docs API is not enabled** | Do B2 with the right project selected (top left), wait a minute, then test again. |
| Test: **The Google account is blocked from this app** | Chrome is signed in with a different account than the one used in Google Cloud. Sign Chrome in with the work account. |
| Popup: **Setup not finished** | Part C isn't done yet, or the extension wasn't reloaded (C3). |
| Popup: **The active tab is not a Google Docs document** | Click the icon while a Google Doc (docs.google.com/document/…) is the open tab. |
| Auto mode does nothing | Click **Renumber now** once in that document, check that **Auto-update this document** is ticked, and reload the Docs tab once after turning auto mode on. |
| No **Numbering ▾** button in Docs | Reload the Docs tab after installing or updating the extension. Use the toolbar icon meanwhile. |
| The Windows "Extract All" result has two folders inside each other | In A3, select the inner folder, the one that contains `manifest.json`. |
