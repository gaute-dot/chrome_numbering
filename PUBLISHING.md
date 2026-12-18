# Publishing in the Chrome Web Store, click by click

The result: the extension is in the Chrome Web Store, visible only to your
company's Google Workspace domain. Every new version published on GitHub is
uploaded automatically, and after Google's review everyone's Chrome updates
by itself.

| Part | What | Time |
| --- | --- | --- |
| 1 | Developer account and trader verification | 20 min + verification wait |
| 2 | First upload and store listing | 45 min + review wait (usually a few days) |
| 3 | Automatic updates from GitHub | 20 min |
| 4 | New versions from then on | 1 min each |

Use the **work account** everywhere. Google sometimes renames buttons. If a
name differs slightly, look for the closest match.

---

## Part 1: Developer account

### Step 1. Turn on 2-step verification
Google requires it for publishing.
1. Open <https://myaccount.google.com/signinoptions/twosv> with the work account.
2. If it says **On**, continue to step 2. Otherwise click **Turn on 2-Step
   Verification** and follow the instructions.

### Step 2. Register as a developer and declare trader status
1. Open <https://chrome.google.com/webstore/devconsole>.
2. Accept the **developer agreement** and the **privacy policy**.
3. Pay the one-time **$5** registration fee.
4. Go to **Account** in the left menu:
   - **Publisher name / display name:** the company name.
   - **Contact email:** a company address, e.g. a shared mailbox. Click
     **Verify** and enter the code sent to that address.
5. Under **Trader status** (may be called *Trader declaration*), choose
   **Trader**. The extension is published by and for the company. See the
   README's trader notes for why.
6. Fill in the trader details **exactly as the company is registered**: legal
   company name, address, phone number and email. Use the **same spelling
   of the name** everywhere, including the payment profile. Mismatches are
   the most common reason verification stalls.
7. Verify the phone number (code by SMS) and the email when asked. Google may
   also ask for a company number (DUNS) or documents. Verification can take
   a few days, and you can continue with part 2 meanwhile.

> **Optional: group publisher.** To publish under a shared company account
> instead of a personal one (so colleagues can also manage the item, and
> your personal details aren't shown), look for **Group publisher** under
> **Account** (or the account menu at the top). It is linked to a Google
> Group of the company's developers. Each member needs their own registered
> developer account. The trader details are then given for the group
> publisher. Set this up **before** step 4, so the item is created under the
> group.

The Chrome Web Store shows the verified trader details on the store page.
With private publishing (step 7), only people in your domain can see that
page.

---

## Part 2: First upload and store listing

### Step 3. Build the first package on GitHub
1. Open <https://github.com/gaute-dot/chrome_numbering/actions>.
   If GitHub asks to enable workflows, click **I understand my workflows,
   go ahead and enable them**.
2. In the left list, click **Chrome Web Store release**.
3. Click **Run workflow** (on the right):
   - **What to do:** `build only`
   - **Version:** leave empty
   - click the green **Run workflow** button.
4. Wait about 1 minute and refresh the page. Click the run with the green ✔.
5. At the bottom, under **Artifacts**, click **store-package-…** to download it.
6. Unzip the download **once**. Inside is
   `docs-heading-numbering-1.3.0.zip`. **Don't unzip that one**: it is the
   file to upload.

### Step 4. Create the item in the Chrome Web Store
1. Open <https://chrome.google.com/webstore/devconsole>. If you created a
   group publisher, select it in the publisher menu at the top first.
2. Click **+ New item**.
3. Drag `docs-heading-numbering-1.3.0.zip` into the upload window, or click
   **Browse files** and select it.
4. The item opens as a **draft**. Look at the browser's address bar:
   ```
   https://chrome.google.com/webstore/devconsole/PUBLISHER-ID/EXTENSION-ID/edit
   ```
   Copy both values into a note:
   - **Publisher ID:** the long value with dashes after `devconsole/`
   - **Extension ID:** the 32 letters after that
   The Extension ID is also shown on the item's **Package** page.

### Step 5. Fill in and publish the privacy policy
The policy is the file `PRIVACY.md`, published from the repository.
1. Open <https://github.com/gaute-dot/chrome_numbering/blob/unleashed/vibrant-cray-obof2t/PRIVACY.md>.
2. Click the pencil icon ✏️ (**Edit this file**) at the top right of the text.
3. Replace `[COMPANY NAME]`, `[CONTACT EMAIL]` and `[COMPANY ADDRESS]` with
   the company's details. Use the same ones as the trader details.
4. Click **Commit changes…**, then **Commit changes** again in the dialog.
5. The privacy policy URL is the link from point 1. Copy it for step 6.

### Step 6. Fill in the store listing
Open the file `store/listing.md` in the repository (on GitHub, click it). It
has every text ready to copy.

In the Developer Dashboard, on the draft item:
1. **Store listing** (left menu):
   - **Description**, **Category** and **Language:** copy from `listing.md`.
   - **Store icon:** upload `icons/icon128.png`.
   - **Screenshots:** upload `store/screenshot-1.png`,
     `store/screenshot-2.png` and `store/screenshot-3.png`, in that order.
   - **Small promo tile:** upload `store/promo-small.png`.
   - To download these images from GitHub: click the file, then the
     download icon ⬇ (**Download raw file**) at the top right.
   - Click **Save draft**.
2. **Privacy** (left menu; may be called *Privacy practices*):
   - **Single purpose**, each **permission justification**, **remote code**,
     **data usage** and the three **certifications**: copy and tick as in
     `listing.md`.
   - **Privacy policy URL:** the link from step 5.
   - Click **Save draft**.
3. **Test instructions** (if the dashboard shows this section): copy the
   block from `listing.md`. It tells Google's reviewers how to check the
   extension.

### Step 7. Store Client ID, final package and submit
The store version has its own extension ID, so it needs its own Client ID in
Google Cloud.

**7a. Create the Client ID**
1. Open <https://console.cloud.google.com/auth/clients>. Check at the top left
   that the project **Docs Heading Numbering** is selected.
2. Click **+ Create client**.
3. **Application type:** **Chrome extension**.
4. **Name:** `Docs Heading Numbering (store)`.
5. **Item ID:** the **Extension ID** from step 4.
6. Click **Create**, and copy the **Client ID**.

**7b. Save the three IDs in the repository**
1. Open <https://github.com/gaute-dot/chrome_numbering/blob/unleashed/vibrant-cray-obof2t/store-config.json>.
2. Click the pencil icon ✏️ (**Edit this file**).
3. Fill in the three values between the quotes:
   ```json
   {
     "storeClientId": "1234567890-abc….apps.googleusercontent.com",
     "extensionId": "abcdefghijklmnopabcdefghijklmnop",
     "publisherId": "12345678-abcd-1234-abcd-1234567890ab"
   }
   ```
4. Click **Commit changes…**, then **Commit changes**.

None of these values are secret.

**7c. Build and upload the final package**
1. Repeat step 3, but type `1.3.1` in **Version**.
2. In the Developer Dashboard, open the item, then **Package** →
   **Upload new package**, and upload `docs-heading-numbering-1.3.1.zip`.

**7d. Distribution**
1. Click **Distribution** in the left menu.
2. **Payments:** Free of charge.
3. **Visibility:** **Private**, then choose **everyone at [your domain]**.
   Not "Trusted testers" or a list of emails.
4. **Distribution regions:** All regions.
5. Click **Save draft**.

**7e. Submit**
1. Click **Submit for review** at the top right.
2. Leave **Publish automatically after review** switched on, if offered.
3. Click **Submit**.

You get an email when it's approved, usually within a few days. Check the
**Status** page in the dashboard for questions from Google.

**7f. Install the store version** (after approval)
1. Open `https://chromewebstore.google.com/detail/EXTENSION-ID`, using the
   Extension ID from step 4, and click **Add to Chrome**.
2. Go to `chrome://extensions` and click **Remove** on your old developer
   copy (the one with "Developer mode" and an ID ending in `…befbkc`).
3. The setup page opens: click **Test sign-in**, choose the work account,
   then **Allow**.

To install it for the whole company (Workspace admins only):
1. Go to <https://admin.google.com> → **Devices** → **Chrome** → **Apps &
   extensions** → **Users & browsers**.
2. Choose the organizational unit, then click the yellow **+** → **Add Chrome
   app or extension by ID**.
3. Paste the Extension ID, choose **From the Chrome Web Store**, then **Save**.
4. Set **Installation policy** to **Force install** (or **Allow install**),
   then click **Save**.

---

## Part 3: Automatic updates from GitHub

GitHub signs in to the Chrome Web Store with a Google Cloud **service
account**. Its key is stored encrypted in GitHub.

### Step 8. Turn on the Chrome Web Store API
1. Open <https://console.cloud.google.com/apis/library/chromewebstore.googleapis.com>
   with the project **Docs Heading Numbering** selected.
2. Click **Enable**.

### Step 9. Create the service account and store its key in GitHub
1. Open <https://console.cloud.google.com/iam-admin/serviceaccounts>.
2. Click **+ Create service account**.
   - **Service account name:** `chrome-web-store-publisher`
   - Click **Create and continue**.
   - **Grant this service account access to project:** add **no role**.
     Click **Continue**.
   - Click **Done**.
3. In the list, copy the service account's **email**. It ends in
   `.iam.gserviceaccount.com`, and is needed in step 10.
4. Click the service account → **Keys** tab → **Add key** → **Create new key**
   → **JSON** → **Create**. A `.json` file downloads.
   - If Google says **key creation is disabled** by an organization policy,
     a Workspace or Cloud admin must allow it for this project:
     1. Open **IAM & Admin** → **Organization policies**.
     2. Find **Disable service account key creation** → **Manage policy**.
     3. Choose **Override parent's policy** → **Replace** → **Enforcement: Off**
        → **Set policy**.
     4. Then repeat point 4.
5. Open the downloaded `.json` file in TextEdit (Mac) or Notepad (Windows).
   Select everything (**⌘ A** or **Ctrl + A**) and copy it.
6. Open <https://github.com/gaute-dot/chrome_numbering/settings/secrets/actions>.
   Click **New repository secret**.
   - **Name:** `CWS_SERVICE_ACCOUNT_KEY`
   - **Secret:** paste the copied text.
   - Click **Add secret**.
7. **Delete the downloaded `.json` file** from the computer and empty the
   trash. GitHub now has the only copy, encrypted.

### Step 10. Link the service account in the Developer Dashboard
1. Open <https://chrome.google.com/webstore/devconsole>, with the group
   publisher selected if you use one.
2. Click **Account** in the left menu. On some accounts the setting is under
   the publisher's **Settings**.
3. Find **Service account**, paste the email from step 9.3, and click
   **Save** (or **Add**).

### Step 11. Test the connection
1. Open <https://github.com/gaute-dot/chrome_numbering/actions> → **Chrome Web
   Store release** → **Run workflow**.
2. **What to do:** `check connection` → **Run workflow**.
3. After about a minute, a green ✔ means everything works. With a red ✘,
   click the run and then the red step. The message names the step in this
   guide to recheck.

---

## Part 4: Releasing a new version

Whenever the code on GitHub has changed and should go out:

1. Open <https://github.com/gaute-dot/chrome_numbering/releases> → **Draft a
   new release**.
2. **Choose a tag** → type a new version **higher than the current one**,
   e.g. `v1.4.0` → click **Create new tag: v1.4.0 on publish**.
3. **Release title:** e.g. `1.4.0`. You can add a description of what's new.
4. Click **Publish release**.

GitHub then:
1. runs the tests,
2. builds the package and attaches it to the release,
3. uploads it to the Chrome Web Store and submits it for review.

You can follow this under **Actions**. After Google approves it, everyone's
Chrome installs the update within a few hours.

Version numbers: use `MAJOR.MINOR.PATCH`, and always count up: `1.3.1` →
`1.3.2` for fixes, `1.4.0` for new features.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Upload in step 4 says **"key" field is not allowed** | The ZIP wasn't built by GitHub (step 3). Use the file from **Artifacts**, not a ZIP downloaded with **Code → Download ZIP**. |
| Upload says the **version must be higher** | Build again (step 3 or a release) with a higher version number. |
| Store version: Test sign-in says **bad client id** | `storeClientId` in `store-config.json` doesn't match the Client ID created for the store Extension ID (step 7a). Fix it, then publish a new release. |
| **Visibility "Private → domain"** is missing in step 7d | The developer account isn't the Workspace account, or the domain doesn't allow it. Ask the Workspace admin, or use the same work account for step 2. |
| Review rejected with **"functionality could not be tested"** | Reply on the dashboard's **Status** page with the test instructions from `listing.md`, and offer a short screen recording. Or attach the recording to the next submission. |
| Release run: warning **"upload skipped: not set up yet"** | Part 3 isn't finished, or a value in `store-config.json` is empty. The ZIP was still attached to the release. |
| Release run fails with **login failed** | The secret in step 9.6 is incomplete. Create a new key (step 9.4) and replace the secret. |
| Release run fails with **401/403** | Step 8 (API enabled) or step 10 (service account linked) is missing. |
| Release run fails with **404** | Extension ID or Publisher ID in `store-config.json` is wrong (step 7b). |
| Trader verification is stuck | The name differs between account, payment profile and documents. Make them identical. Changing details later means switching to non-trader and back to trader, which restarts verification. |
