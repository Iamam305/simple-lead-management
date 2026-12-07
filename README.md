# Fieldwork CRM

Fieldwork is a single-workspace Next.js app for Shopify outreach. Paste a CSV or upload a file, move a batch of prospects into the working set, and keep dated notes on each lead.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and create the owner account with your email and a password of at least 15 characters. Signup opens the CRM without email verification. Registration closes once the first account is created. Use the same email and password to sign in.

Fieldwork stores its leads and owner account in `.data/fieldwork.sqlite` by default. Keep that file on persistent storage. For a local backup, stop the app before copying the database and any companion files in `.data`.

## Build and migrate

`npm run build` applies pending SQL migrations before compiling Next.js. It stops if a migration fails. The lead database shows the production build time. `npm run dev` also applies migrations before starting.

To migrate without building, run `npm run db:migrate`. The runner loads the same environment files as Next.js and records each applied migration. If your build environment and runtime use different databases, run that command against the runtime database before starting the app.

## Work with leads

Choose **Add lead** to create a single record. Enter a name, type any level, and use **Add field** for any other details. The **Lead set** field defaults to your current set, or **Raw leads** from the lead database.

1. Select **Import CSV** and paste data or choose a file. Review the first three rows before importing. The first row provides field names. Each remaining row creates one lead.
2. Search any imported field and combine the status and level filters in any lead view. Pick rows individually, or set **Rows per page** to 50 and select the page. Selection carries across pages within the current search and view.
3. Use **Move to** on a selection or an open record, choose a lead set, and select **Move**. Use **Working set** for active outreach, **Completed** for successful leads, and **Unqualified** for leads you stop pursuing. You can move a lead back to **Raw leads** or another set at any time. Its status, notes, and fields stay with it.
4. In **Suggestions**, edit or add reusable prompts. Optional keywords match the lead’s level or its latest dated note. Prompts without keywords apply to every lead. The placeholders `{store}`, `{contact}`, and `{website}` fill in from the lead. From a lead, you can copy the wording or use it as the starting point for a note.

Imports support up to 50,000 records and 25 MiB per file. Field values remain strings, including leading zeros and line breaks. Blank headers receive column names, duplicate headers receive numbered suffixes, and extra cells get their own columns. Common headers such as Store, Website, Contact, and Level populate the summary. Intentional reimports create additional records.

Change a lead's **Status** to **New**, **Message sent**, **In talks**, **Converted**, or **Lost**. Existing records start with **Not set**. New manual leads default to **New**. CSV columns named Status, Lead Status, or Outreach Status populate the status when the value is recognized.

## Use hosted Turso storage

Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the build and hosting environments. A fresh Turso database starts with an empty workspace after the migrations run.

For hosting, use a Node.js host or container with HTTPS and pass those variables to the server at runtime. Run `npm run build`, then `npx next start --hostname 0.0.0.0` if the host needs an external listener. Keep a fresh deployment private until you create its owner account. The first person to sign up becomes the owner. Choose a host or proxy that accepts requests up to the import size you need.

To open the read-only workspace with fictional sample leads, set `CRM_DEMO=1` when migrating and starting the server. The sample uses its own local database and requires its own owner setup.
