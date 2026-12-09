# Notion CMS sync

The SLEDMC CMS is managed in the Notion workspace under **SLEDMC-CMS**. GitHub remains the production JSON source consumed by the existing React site; this workflow publishes approved Notion edits into the exact existing JSON paths.

## Notion data sources

- **CMS JSON Documents** (`collection://431c499e-89f8-8113-8a71-000bb999bdba`): canonical full-file content for 143 existing JSON documents:
  - 21 collection files (including a mirror of testimonials; testimonials are excluded from this adapter).
  - 117 page-section files.
  - 5 site-wide settings files.
- **Testamonials**: existing structured database, synced by the original adapter to `data/collections/testimonials.json`.

Each CMS JSON Documents row represents one repository JSON file. The `Source File` property must be a path under `data/collections/`, `data/pages/`, or `data/site/`. JSON is stored in `Content Part 1` through `Content Part 4` in order. Set `Status` to `Published` to publish it; Draft rows are ignored. `Content Type` must match the parsed JSON top-level type.

The importer preserves existing JSON structure and local asset paths. Do not put secrets in CMS content.

## GitHub configuration

Repository **Settings → Secrets and variables → Actions**:

**Secrets**
- `NOTION_TOKEN`: the Internal Integration Secret for the `sledmc-cms-sync` integration. Never put this value in source code or chat.

**Variables**
- `NOTION_TESTIMONIALS_DATABASE_ID`: the database ID for the existing Testamonials database (not its `collection://` data-source URL).
- `NOTION_CMS_JSON_DATA_SOURCE_ID`: the data-source UUID for CMS JSON Documents: `431c499e-89f8-8113-8a71-000bb999bdba`. You may use the bare UUID or the full `collection://` URI.

In Notion, share both **Testamonials** and **CMS JSON Documents** directly with the `sledmc-cms-sync` integration. Sharing only the parent page may not grant API access to the database.

## Workflow

The **Sync Notion CMS** GitHub Actions workflow runs manually and hourly. It:
1. Exports published CMS JSON Documents with the Notion data-source API.
2. Validates every file path, JSON payload, content type, duplicate path, and non-empty dataset before writing.
3. Runs the dedicated testimonials adapter.
4. Commits changed files under `data/` only.

The JSON document adapter never writes `data/collections/testimonials.json`; the original testimonials adapter remains responsible for that file. Empty datasets, invalid JSON, duplicate paths, and paths outside the approved data folders fail the run instead of overwriting content.

After the commit reaches the Vercel-connected deployment branch, Vercel builds and deploys the updated site.

## Local checks

```bash
node --check scripts/cms/sync-json-documents.mjs
node --check scripts/cms/sync-testimonials.mjs
```
