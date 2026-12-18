# Home page and privacy policy on moderskipet.no (WordPress)

Google's sign-in verification needs a home page and a privacy policy on a
domain you own. These two files make them on the Moderskipet WordPress site:

| File | WordPress page | Address |
|---|---|---|
| `home-custom-html.html` | **Docs Heading Numbering** | `https://moderskipet.no/docs-heading-numbering/` |
| `privacy-blocks.html` | **Privacy policy** (child page) | `https://moderskipet.no/docs-heading-numbering/privacy/` |

Time needed: about 15 minutes. You need to be an **Administrator** on the
WordPress site, because the home page uses a Custom HTML block with its own
styling.

---

## 1. Get the file contents

On GitHub, open the file (for example
`website/home-custom-html.html`), click the **Copy raw file** button
(two overlapping squares, top right of the file), and paste it where the
steps below say.

## 2. Create the home page

1. In WordPress: **Pages → Add New Page**.
2. Title: `Docs Heading Numbering`.
3. Click the **+** (block inserter), search for **Custom HTML**, and add
   that block.
4. Paste the whole contents of `home-custom-html.html` into the block.
5. In the right sidebar (**Page** tab):
   - **URL / Slug:** `docs-heading-numbering`
   - If your theme offers a **Template** such as "Full width" or "No
     sidebar", choose it. The page looks best with a wide content area.
6. Click **Publish**.

## 3. Create the privacy page

1. **Pages → Add New Page**.
2. Title: `Privacy policy – Docs Heading Numbering`.
3. Open the editor menu **⋮** (top right) → **Code editor**, or press
   Ctrl + Shift + Alt + M (Cmd + Shift + Option + M on Mac).
4. Paste the whole contents of `privacy-blocks.html`.
5. Click **Exit code editor**. The text now shows as normal headings,
   paragraphs and lists, which you can edit later like any page. If
   WordPress shows "This block contains unexpected content", click
   **Attempt recovery**.
6. In the right sidebar:
   - **URL / Slug:** `privacy`
   - **Parent page:** `Docs Heading Numbering`
7. Click **Publish**.

## 4. Check

- Open `https://moderskipet.no/docs-heading-numbering/`. The dark card
  with "Structure that numbers itself." should show, and **Privacy policy**
  should open the second page.
- If the styling is missing (plain unstyled text), the account is not an
  Administrator, or a security plugin strips styles. Ask the site
  administrator to paste the block instead.
- The **Add to Chrome** button opens the Chrome Web Store page. Until the
  store listing is public, people outside Moderskipet will see "item not
  available"; that is expected.

## 5. Use the addresses

- **Google Cloud → Branding**
  (<https://console.cloud.google.com/auth/branding>):
  - Application home page: `https://moderskipet.no/docs-heading-numbering/`
  - Privacy policy: `https://moderskipet.no/docs-heading-numbering/privacy/`
  - Authorized domain: `moderskipet.no`
- **Chrome Web Store dashboard:**
  - **Privacy** → Privacy policy URL: the privacy address above.
  - **Store listing** → Homepage URL: the home address above.

## 6. Verify the domain in Search Console

Google checks that you control `moderskipet.no`. Use the **same Google
account** that owns the Cloud project.

1. Open <https://search.google.com/search-console> → **Add property** →
   **Domain** → `moderskipet.no` → **Continue**.
2. Google shows a **TXT record** (`google-site-verification=…`). Copy it.
3. Add it at the company that manages the domain's DNS (for example
   Domeneshop, One.com, or the web host): a new **TXT** record on the
   domain itself (host `@` or empty), with the copied value.
4. Wait 5–30 minutes, then click **Verify** in Search Console.

The TXT record changes nothing on the website or e-mail. If someone else
manages the DNS, send them step 3.

## Keeping the privacy page up to date

`PRIVACY.md` in this repository and `privacy-blocks.html` hold the same
text. If the policy changes, update both (or ask for both to be
regenerated) and paste the new version into the WordPress page.
