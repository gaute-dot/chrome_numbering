# Google sign-in verification: recording script

Google must verify the extension's sign-in before people outside
Moderskipet can use it, because it asks to edit Google Docs (a *sensitive*
permission). Part of the application is a short screen recording on
YouTube. This page shows exactly what to record.

Time needed: about 30 minutes, including the preparation.

---

## Part A: before recording

### A1. Switch the sign-in screen to External

Moderskipet users are not affected by this.

1. Open <https://console.cloud.google.com/auth/audience> and make sure the
   project at the top is the one with the store client
   (`171078795248-…`).
2. Under **User type**, click **Make external**, then **Confirm**.
3. Under **Publishing status**, leave it on **Testing** for now. Under
   **Test users**, click **+ Add users** and add the Google account you
   will record with if it is **not** a Moderskipet account. A Moderskipet
   account can always sign in and works fine for the recording.

### A2. Fill in the branding

Open <https://console.cloud.google.com/auth/branding>:

- **App name:** `Docs Heading Numbering`. Use exactly the store name.
- **User support email:** your address.
- **App logo:** `icons/icon128.png`. A logo also needs Google's review,
  so it can be left out.
- **Application home page:** a page on a domain you own (see Part D).
- **Privacy policy:** the same domain, for example
  `https://moderskipet.no/docs-heading-numbering/privacy`.
- **Authorized domains:** that domain, for example `moderskipet.no`.
- **Developer contact:** your address.

Click **Save**.

### A3. Make the consent screen appear in the recording

Chrome remembers that you already allowed the extension, so the Google
window would not appear. To see it again:

1. Open <https://myaccount.google.com/connections>, find
   **Docs Heading Numbering** and click **Delete all connections…**
   (it only removes the permission; nothing else).
2. Restart Chrome.

### A4. Prepare the browser

- Use one Chrome window, about 1280 × 800, zoom 100 %.
- Close other tabs. Hide bookmarks (Ctrl/Cmd + Shift + B).
- Chrome's language should be **English** (Google requires English, or
  English captions).
- Pin the extension: puzzle icon → pin **Docs Heading Numbering**.

### A5. Create the demo document

Create a new Google Doc called **Verification demo** and paste the text
below. Then set the styles shown in brackets with the style menu
(“Normal text” ▾), and remove the bracket notes.

```
Verification demo                         [Title]
Introduction                              [Heading 2]
This document shows how Docs Heading Numbering works (see chapter [[Method]]).
Background                                [Heading 3]
Earlier work                              [Heading 4]
Figure: Map of the pilot sites            [Normal text]
Method                                    [Heading 2]
Data collection                           [Heading 3]
Table: Sample sizes per site              [Normal text]
As shown in Figure [[Map of the pilot sites]] and section [[Data collection]], the samples were small.
```

Close the document tab when it is ready.

### A6. Start the recorder

- **Mac:** QuickTime Player → File → New Screen Recording, or
  Cmd + Shift + 5 → record the Chrome window.
- **Windows:** Snipping Tool → Record, or Xbox Game Bar (Win + G).
- **Any:** Loom (loom.com) also works.

No sound is needed. Short captions can be added in YouTube or spoken
aloud, if you like.

---

## Part B: what to record (about 2 minutes)

Do each step slowly and pause 2 seconds on every screen. **The
bold items are the ones Google checks.**

| # | Do this | Must be visible |
|---|---|---|
| 1 | Show `chrome://extensions` with **Docs Heading Numbering** and its **ID** `ocedadaablglaginjhgeplcmjapklfee`. | The extension name and ID. |
| 2 | Open the **Verification demo** document. | The un-numbered headings. |
| 3 | Click **Numbering ▾** by the Docs menus, then **Renumber now**. | |
| 4 | The Google window opens. If it shows an address bar, click in it and press End so the whole URL is shown, and pause 3 seconds. Chrome's sign-in window often has no address bar; then do step 4b instead. | __The URL containing `client_id=171078795248-…`.__ |
| 4b | Only if step 4 showed no URL: before step 2, open <https://console.cloud.google.com/apis/credentials>, click the **Chrome extension** client and pause on it. | __The Client ID `171078795248-…` and the Item ID `ocedadaablglaginjhgeplcmjapklfee` on the same screen.__ |
| 5 | Choose your account. On the permission screen, pause 3 seconds. | __The app name *Docs Heading Numbering* and the permission *See, edit, create and delete all your Google Docs documents*.__ |
| 6 | Click **Continue** / **Allow**. | |
| 7 | Back in the document, the numbers appear. Scroll through it. | __The headings (Chapter 1 – …, 1.1, 1.1.1), Figure 1, Table 1 and the references (chapter 2, Figure 1, section 2.1).__ This shows what the permission is used for. |
| 8 | Optional: open **Numbering ▾**, tick **Auto mode**, add a new Heading 2 “Results” above “Method”, wait 3 seconds. | The numbers and the reference “see chapter 3” update by themselves. |
| 9 | Optional: **File → Version history → See version history**. | The extension's changes are ordinary, undoable edits. |
| 10 | Stop the recording. | |

Captions to use (in YouTube or spoken), one per step:

1. “This is the Docs Heading Numbering Chrome extension.”
2. “A Google Doc with headings, a figure and a table, without numbers.”
3. “The user clicks Renumber now.”
4. “The extension signs in with Google using OAuth client 171078795248 (shown in the URL, or on the Cloud Console client page).”
5. “It asks for permission to edit Google Docs documents.”
6. “The user allows access.”
7. “The extension used the Google Docs API to write the heading, caption and cross-reference numbers into this document. It only edits the document the user is working in, and only when asked.”
8. “With auto mode, numbers update while the user types.”
9. “Every change is a normal edit in the version history.”

---

## Part C: upload to YouTube

1. Open <https://studio.youtube.com> → **Create** → **Upload videos**.
2. **Title:** `Docs Heading Numbering – OAuth verification demo`
3. **Description:**
   ```
   Demonstration of the Docs Heading Numbering Chrome extension for Google OAuth verification.
   OAuth client: 171078795248-imdlsnsjeoqpp1324r6q2rn4k4tgur3p.apps.googleusercontent.com
   Scope: https://www.googleapis.com/auth/documents
   The extension reads the open Google Doc through the Google Docs API and writes heading, caption and cross-reference numbers back into it, only when the user asks (or in optional auto mode).
   ```
4. **Audience:** No, it's not made for kids.
5. **Visibility:** **Unlisted**. Google can watch it; nobody can find it.
6. Copy the video link.

---

## Part D: submit for verification

1. A home page and privacy policy on your own domain are required. The
   text of `PRIVACY.md` can be used as the privacy page. The home page can
   be short: name, one paragraph, link to the store, link to the privacy
   policy, contact e-mail.
2. Verify the domain in Google Search Console
   (<https://search.google.com/search-console>) with the **same Google
   account** that owns the Cloud project.
3. Open <https://console.cloud.google.com/auth/verification> →
   **Prepare for verification**. Fill in:
   - **Scopes justification:**
     ```
     The extension numbers headings, figure and table captions and cross-references in the Google Doc the user is working in. It needs https://www.googleapis.com/auth/documents to read the document structure (headings and captions) and write the numbers back with documents.batchUpdate. It only accesses the document open in the active tab, and only when the user clicks "Renumber now", presses the keyboard shortcut, or has turned on auto mode for that document. No document content is stored or sent anywhere other than the Google Docs API. A narrower scope is not available: documents.readonly cannot write numbers, and drive.file would only cover documents created by the extension.
     ```
   - **Demo video:** the YouTube link from Part C.
4. Submit. Google usually answers by e-mail within a few days to a few
   weeks, sometimes with questions. Reply to those in the same e-mail
   thread.
5. When approved: on <https://console.cloud.google.com/auth/audience>,
   click **Publish app**. Then switch the store listing to **Public**.
