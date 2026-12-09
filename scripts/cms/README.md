# Notion CMS publishing

The **SLEDMC-CMS** Notion workspace is the editing interface for the website. The **Sync Notion CMS** GitHub Actions workflow is the single publisher for all supported content sources. It runs manually or hourly, validates all sources, updates the existing website JSON files, and creates one Git commit for all changed content. Vercel deploys from the connected Git branch after that push.

## Publishing rules

- Only rows whose **Status** is exactly **Published** are exported.
- Draft, empty, or missing Status values are not published.
- Existing live JSON is retained when a source has no Published rows, preventing an empty or misconfigured database from wiping the website.
- A source with Published rows exports only those rows. Draft rows are excluded. If a source has zero Published rows, the publisher makes no change to its existing JSON file as a safety measure; this avoids an accidental empty database wiping live content.
- JSON Documents keep their existing full-file JSON contract. The structured Founder Profile and Testamonials databases keep their existing field-to-JSON contracts.
- All sources are read and validated before any output file is written. Invalid JSON, duplicate IDs/paths, missing required fields, or an API/permission error fails the job before commit.

## Connected Notion sources

- **CMS JSON Documents** — `collection://431c499e-89f8-8113-8a71-000bb999bdba`; each row represents a full JSON file under `data/collections/`, `data/pages/`, or `data/site/`. JSON text is concatenated from Content Part 1–4. Content Type must match the parsed top-level type.
- **Founder Profile** — `collection://431c499e-89f8-81a7-8887-000b9de82956`; one Published row maps Name, Designation, Message, and Philosophy to `data/collections/founder.json`.
- **Testamonials** — `collection://431c499e-89f8-80f5-b5c0-000bf21fb61b`; Published rows map ID, Photo, Type, Name, Position, Company, and Testimonial to `data/collections/testimonials.json`.

The Founder Profile and Testamonials structured databases now have a **Status** select property with **Draft** and **Published** options. Existing records were marked Published during setup so current content remains eligible for publishing.

## GitHub Actions configuration

Repository **Settings → Secrets and variables → Actions**:

**Secret**
- `NOTION_TOKEN`: Internal Integration Secret for `sledmc-cms-sync`. Keep it secret; never put it in source code or chat.

**Variables**
- `NOTION_CMS_JSON_DATA_SOURCE_ID`: `431c499e-89f8-8113-8a71-000bb999bdba`
- `NOTION_FOUNDER_PROFILE_DATA_SOURCE_ID`: `431c499e-89f8-81a7-8887-000b9de82956` (optional; this is also the script default)

Share each of the three Notion data sources directly with the `sledmc-cms-sync` integration. Sharing only the parent page may not grant API access.

## Run and verify

Open **GitHub → Actions → Sync Notion CMS → Run workflow**. A successful run reports counts for Published JSON documents, founder profiles, testimonials, and changed files. If any files changed, the workflow creates one commit under `data/`; the Git push triggers Vercel production deployment.

Local syntax check:

```bash
node --check scripts/cms/sync-all.mjs
```
