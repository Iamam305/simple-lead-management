# Fieldwork CRM

Fieldwork is a single-workspace Next.js app for Shopify outreach. Paste a CSV or upload a file, move a batch of prospects into the working set, and keep dated notes on each lead.

## Run locally

Requires Node.js 22 or newer.

Copy `.env.example` to `.env.local` and set `CRM_SETUP_CODE` to a private random value. This command generates one:

```sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and create the owner account using your email, a password of at least 15 characters, and the setup code. Email verification is skipped. After setup, the workspace accepts only that owner account, and you can remove the setup code from the environment. Sign in with the email and password you chose.

Fieldwork stores its leads and owner account in `.data/fieldwork.sqlite` by default. Keep that file on persistent storage. For a local backup, stop the app before copying the database and any companion files in `.data`.

## Work with leads

Choose **Add lead** to create a single record. Enter a name, type any level, and use **Add field** for any other details. The lead goes to **Raw leads** unless you select **Add to working set**, which starts selected when you create a lead from that view.

1. Select **Import CSV** and paste data or choose a file. Review the first three rows before importing. The first row provides field names. Each remaining row creates one lead.
2. In **Raw leads**, search any imported field or filter by level. Pick rows individually, or set **Rows per page** to 50 and select the page. Selection carries across pages within the current search and view.
3. Choose **Move to working set**. Open a record to add activity with a date, or open **Lead fields → Edit fields** to change its level or add or edit arbitrary fields. Moving a lead back to raw leads keeps its notes and fields.
4. In **Suggestions**, edit or add reusable prompts. Optional keywords match the lead’s level or its latest dated note. Prompts without keywords apply to every lead. The placeholders `{store}`, `{contact}`, and `{website}` fill in from the lead. From a lead, you can copy the wording or use it as the starting point for a note.

Imports support up to 50,000 records and 25 MiB per file. Field values remain strings, including leading zeros and line breaks. Blank headers receive column names, duplicate headers receive numbered suffixes, and extra cells get their own columns. Common headers such as Store, Website, Contact, and Level populate the summary. Intentional reimports create additional records.

## Use hosted Turso storage

Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and a private random `CRM_SETUP_CODE` in the hosting environment. A fresh Turso database starts with an empty workspace and needs its own owner setup. The Node.js server creates its tables on first connection.

For hosting, use a Node.js host or container with HTTPS and pass those variables to the server at runtime. Run `npm run build`, then `npx next start --hostname 0.0.0.0` if the host needs a public listener. Choose a host or proxy that accepts requests up to the import size you need.

To open the read-only workspace with fictional sample leads, set `CRM_DEMO=1` before starting the server. The sample uses its own local database and requires its own owner setup.
