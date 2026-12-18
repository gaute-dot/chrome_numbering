# Privacy policy – Docs Heading Numbering

*Last updated: 18 December 2026*

Docs Heading Numbering ("the extension") is a Chrome extension that numbers headings, figure and table captions and cross-references in Google Docs documents. It is published by Moderskipet AS, Trudvangveien 6b, 0364 Oslo, Norway.

## What the extension accesses

- **Content of the Google Docs document you are working in.** When you click **Renumber now**, press the keyboard shortcut, save the numbered part in the panel, or use auto mode, the extension reads that document through Google's official Google Docs API. It then writes the changes back through the same API: heading and caption numbers, cross-reference numbers, heading alignment, and hidden markers (named ranges) that record its numbers and your start, stop, skip and auto-update choices.
- **Your Google sign-in**, only to get permission to use the Google Docs API (permission scope `https://www.googleapis.com/auth/documents`). Chrome's built-in sign-in (`chrome.identity`) handles this. The extension never sees your password.
- **The address of Google Docs tabs**, only to find the ID of the document to number. The extension cannot see the addresses of other websites.
- **Typing activity in Google Docs tabs (auto mode only).** A small script on Google Docs pages notices that a key was pressed, or that text was pasted or clicked. It is used only as a signal to renumber after a short pause. Which keys are pressed and any page content are **not** read, stored or sent anywhere.
- **The Numbering button in Google Docs.** The same script adds a "Numbering" button next to the Docs menu bar. It opens the extension's own panel and does not read the page or the document.
- **Your settings** (levels, prefixes, caption options, auto mode) are stored with Chrome's storage (`chrome.storage.sync`), which Chrome may sync between your own signed-in browsers.

## What the extension does not do

- It does not send any data to the publisher or to any third party. The only network connections are to Google's APIs (`docs.googleapis.com`, and Google's sign-in service through Chrome).
- It does not collect analytics, usage statistics or crash reports.
- It does not sell, share or transfer user data, and does not use it for advertising, credit-worthiness or any purpose other than numbering.
- It does not read documents you have not asked it to number.

## Google API Services User Data Policy

Docs Heading Numbering's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy (<https://developers.google.com/terms/api-services-user-data-policy>), including the Limited Use requirements. Data from Google Docs is used only to provide the numbering feature you ask for, is not transferred to anyone, is not used for advertising, and is not read by humans.

## Data retention

The extension keeps no copies of document content. Changes it makes are part of your Google Docs document and its version history, under Google's terms and, for work accounts, your organization's Google Workspace settings.

## Removing access

Remove the extension at `chrome://extensions`. To withdraw its access to your Google account, open <https://myaccount.google.com/connections> and remove **Docs Heading Numbering**.

## Changes to this policy

If this policy changes, the new version is published on this page with a new date.

## Contact

Questions about this policy: gaute@moderskipet.no, Moderskipet AS, Trudvangveien 6b, 0364 Oslo, Norway.
