# Notion CMS sync

The SLEDMC CMS is managed in the Notion workspace under **SLEDMC-CMS**. GitHub remains the production JSON source consumed by the existing React site; this workflow publishes approved Notion edits into the exact existing JSON paths.

## Notion data sources

- **CMS JSON Documents** (`collection://431c499e-89f8-8113-8a71-000bb999bdba`): canonical full-file content for the website's JSON documents under `data/collections/`, `data/pages/`, and `data/site/`.
- **Testamonials**: structured database synced by the testimonials adapter to `data/collections/testimonials.json`.

The two Notion sources remain separate because the CMS JSON Documents database stores whole JSON files, while Testamonials has individual editable fields for each testimonial. They are now run through one unified sync entry point and one GitHub Actions workflow.

Each CMS JSON Documents row represents one repository JSON file. The `Source File` property must be a path under `data/collections/`, `data/pages/`, or `data/site/`. JSON is stored in `Content Part 1` through `Content Part 4` in order. Set `Status` to `Published` to publish it; Draft rows are ignored. `Content Type` must match the parsed JSON top-level type. The path `data/collections/testimonials.json` is reserved for the structured testimonials database and must not be duplicated in CMS JSON Documents.

The importer preserves existing JSON structure and local asset paths. Do not put secrets in CMS content.

## GitHub configuration

Repository **Settings → Secrets and variables → Actions**:

**Secrets**
- `NOTION_TOKEN`: the Internal Integration Secret for the `sledmc-cms-sync` integration. Never put this value in source code or chat.

**Variables**
- `NOTION_TESTIMONIALS_DATABASE_ID`: the database ID for the existing Testamonials database (not its `collection://` data-source URL).
- `NOTION_CMS_JSON_DATA_SOURCE_ID`: the data-source UUID for CMS JSON Documents: `431c499e-89f8-8113-8a71-000bb999bdba`. You may use the bare UUID or the full `collection://` URI.

In Notion, share both **Testamonials** and **CMS JSON Documents** directly with the `sledmc-cms-sync` integration. Sharing only the parent page may not grant API access to the database.

## Unified workflow

The **Sync Notion CMS** GitHub Actions workflow runs manually and hourly. It:
1. Runs `scripts/cms/sync-all.mjs`, the single entry point for all Notion CMS adapters.
2. Exports and validates published CMS JSON Documents.
3. Exports and validates structured testimonials.
4. Commits all changed files under `data/` together.

The two adapters retain their respective Notion API versions and data schemas, but execute as one job. If either adapter fails, the workflow fails and does not commit a partial sync. Empty datasets, invalid JSON, duplicate paths, and paths outside the approved data folders fail the run instead of overwriting content.

After the commit reaches the Vercel-connected deployment branch, Vercel builds and deploys the updated site.

## Local checks

```bash
node --check scripts/cms/sync-all.mjs
node --check scripts/cms/sync-json-documents.mjs
node --check scripts/cms/sync-testimonials.mjs
```
