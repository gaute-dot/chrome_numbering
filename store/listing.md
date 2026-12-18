# Chrome Web Store listing texts

Copy each block into the matching field in the Developer Dashboard
(see `PUBLISHING.md`, step 6). Text in **[BRACKETS]** must be replaced.

---

## Store listing tab

**Name** (taken from the package): `Docs Heading Numbering`

**Summary** (taken from the package):
```
Numbering for Google Docs: headings (1, 1.1, 1.1.1), figure and table captions, and self-updating cross-references.
```

**Description:**
```
Automatic, multi-level numbering for Google Docs – for reports, theses and papers.

HEADINGS
• Heading 2 → 1, Heading 3 → 1.1, Heading 4 → 1.1.1 (levels are configurable)
• Custom text per level, e.g. "Chapter 1 – Introduction" or "Kapittel 1: Innledning"
• Numbers, letters or Roman numerals per level: 1, 01, A, a, I, i
• Appendices: Appendix A, A.1, Figure A.1 – even after the references
• Numbered headings are aligned left with the body text

FIGURES AND TABLES
• Write "Figure: Map of the area" – it becomes "Figure 3: Map of the area"
• Numbering through the whole document (Figure 1, 2, 3) or per chapter (Figure 2.1, 2.2)
• Labels can be changed, e.g. Figur / Tabell

CROSS-REFERENCES
• Write "see chapter [[Method]]" – it becomes "see chapter 2"
• References stay correct when chapters and figures move
• Missing or skipped targets are flagged

ONLY THE PART THAT BELONGS TO THE PAPER
• Choose where numbering starts and stops (e.g. from "Introduction" to before "References")
• Skip single headings or captions (e.g. "Acknowledgements")
• Choices are stored invisibly in the document

UPDATING
• A "Numbering" button next to the Docs menus, the toolbar icon, or Alt+Shift+N
• Optional auto mode while you type, only in documents you have numbered, and can be paused per document
• "Remove all numbers" takes everything out again

Works through Google's official Google Docs API. No data is sent anywhere else.

Free to use. If it saves you time: https://buymeacoffee.com/gautebiversen

DISCLAIMER
Docs Heading Numbering is experimental software, provided "as is" without warranty of any kind. It edits your documents directly through the Google Docs API. Check the result, and use Google Docs' version history (File → Version history) to undo changes if needed. Use is at your own discretion and risk. The developer accepts no responsibility for lost or changed content, or any other damage resulting from its use.

ANSVARSFRASKRIVELSE
Docs Heading Numbering er eksperimentell programvare som leveres «som den er», uten noen form for garanti. Den endrer dokumentene dine direkte via Google Docs API. Kontroller resultatet, og bruk versjonsloggen i Google Dokumenter (Fil → Versjonslogg) for å angre endringer ved behov. Bruk skjer etter eget skjønn og på egen risiko. Utvikleren tar ikke ansvar for tapt eller endret innhold eller annen skade som følge av bruken.
```

**Category:** `Productivity` → `Workflow & Planning` (or the closest
productivity category offered).

**Language:** `English`

**Graphic assets** (files in the `store` folder of this repository):
- Store icon: `icons/icon128.png`
- Screenshots (in this order): `store/screenshot-1.png` (Numbering button and panel in Docs), `store/screenshot-2.png` (settings), `store/screenshot-3.png` (welcome page)
- Small promo tile: `store/promo-small.png`

**Official URL:** leave empty. **Homepage URL / Support URL:** optional, e.g.
the company intranet page or the GitHub repository if colleagues can open it.

---

## Privacy tab

**Single purpose description:**
```
Numbers headings, figure and table captions, and cross-references in the Google Docs document the user is working in, and keeps those numbers up to date.
```

**Permission justifications:**

`identity`
```
Signs the user in with Chrome's built-in Google sign-in to get permission to read and update the current Google Docs document through the official Google Docs API.
```

`storage`
```
Stores the user's numbering settings (heading levels, prefix texts, caption options, auto mode) with chrome.storage.
```

`activeTab`
```
When the user clicks the toolbar icon or presses the keyboard shortcut, reads the URL of the current tab to find the ID of the Google Docs document to number. No other tabs are accessed.
```

Host permission `https://docs.google.com/document/*`
```
Reads the address of open Google Docs document tabs to find the document ID (for the Numbering button, the keyboard shortcut and auto mode), and runs the content script that adds the Numbering button. No other sites are accessed.
```

Host permission `https://docs.googleapis.com/*`
```
Calls the official Google Docs API to read the current document's structure and write the updated numbers.
```

Content script on `https://docs.google.com/document/*` (may be listed under host permissions):
```
Adds a "Numbering" button next to the Google Docs menu bar that opens the extension's panel (Renumber now, numbered part, auto settings). For the optional auto mode it notices that the user typed, pasted or clicked, so numbering can be updated after a short pause. It does not read keys, text or page content.
```

**Remote code:** `No, I am not using remote code.`

**Data usage – what user data is collected:** tick **Website content**
(the document's text and structure are read through the Google Docs API to
calculate numbers). Leave all other categories unticked.

Explanation if a text field is offered:
```
Document content is read through the Google Docs API only to calculate and write numbers into that same document. It is not stored by the extension and not sent anywhere except Google's API.
```

**Certifications:** tick all three:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** the public link to the published privacy policy
(`PUBLISHING.md`, step 5).

---

## Distribution tab

- **Payments:** Free of charge
- **Visibility:** **Private** → **[YOUR DOMAIN]** (everyone in the company's
  Google Workspace domain)
- **Distribution regions:** All regions

---

## Test instructions (for Google's reviewers, if the dashboard asks)

```
This extension is published privately for our Google Workspace domain. Sign-in uses an OAuth client of type "Internal", so only accounts in our domain can authorize it.

How it works:
1. Open a Google Docs document and format some paragraphs as Heading 2 and Heading 3. Add a paragraph "Figure: Example" and a sentence containing [[Example]].
2. Click "Numbering" next to the Docs menu bar (or the extension icon), then "Renumber now". Headings become "Chapter 1 – …", "1.1 …", the caption becomes "Figure 1: Example" and [[Example]] becomes "1".
3. "Settings" (in the popup) shows the configuration page. "Remove all numbers" removes the numbering again.

Without a domain account, the popup, settings page and setup page can still be opened and inspected. The extension only communicates with docs.googleapis.com.
Contact: [CONTACT EMAIL]
```

---

## Promo video (optional, Store listing → "Promo video")

File: `store/promo-video.mp4` (29 s, 1280×720, no sound). The store only
accepts a YouTube link:

1. <https://studio.youtube.com> → **Create** → **Upload videos** → choose the file.
2. Title: `Docs Heading Numbering – numbering for Google Docs`
3. Description:
   ```
   Automatic numbering for Google Docs: headings (1, 1.1, 1.1.1), figure and table captions, and cross-references that stay correct as the document changes. Free Chrome extension.
   ```
4. Not made for kids. Visibility: **Public** or **Unlisted**.
5. Paste the video link into **Store listing → Promo video** in the dashboard.

This video is for the store page only. Google's sign-in verification needs a
separate, real recording: see `store/verification-video.md`.
