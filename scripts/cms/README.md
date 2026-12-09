# SLEDMC Notion CMS publishing

CMS JSON Documents is the single source of truth for all website content. Every row represents one JSON file consumed by the website. There are no separate Founder Profile or Testamonials sync jobs.

## How to publish

1. Open the CMS JSON Documents database inside SLEDMC-CMS.
2. Find the row for the JSON file you want to change.
3. Edit Content Part 1–4. The parts are concatenated in order; leave unused parts blank.
4. Keep Source File unchanged unless intentionally changing the destination. It must be a JSON path under data/collections/, data/pages/, or data/site/.
5. Keep Content Type as array or object, matching the top-level JSON value.
6. Save the Notion row, then run GitHub → Actions → Sync Notion CMS → Run workflow.

The workflow reads every row in this one database, validates all JSON and paths, updates every changed repository JSON file, and makes one Git commit. The push triggers the Vercel deployment connected to the repository.

## Main database

- Data source: collection://431c499e-89f8-8113-8a71-000bb999bdba
- Required properties: Source File (title), Content Type (select: object/array), Group (select), and Content Part 1 through Content Part 4 (text).
- There is no Status property or Draft/Published gate. Every row is included in each sync.
- Founder and testimonials are ordinary JSON documents in this same database, mapped to data/collections/founder.json and data/collections/testimonials.json.

The old Founder Profile and Testamonials databases are not read by the workflow. Their Status properties have been removed. Use the corresponding rows in CMS JSON Documents for future edits.

## GitHub Actions configuration

Repository Settings → Secrets and variables → Actions:

Secret:
- NOTION_TOKEN: Internal Integration Secret for sledmc-cms-sync. Never put it in source code or chat.

Variable:
- NOTION_CMS_JSON_DATA_SOURCE_ID: 431c499e-89f8-8113-8a71-000bb999bdba

Share CMS JSON Documents directly with the sledmc-cms-sync Notion integration. Sharing only the parent page may not grant API access.

## Safety and behaviour

- Every row must contain valid JSON. A malformed row fails the run before any JSON file is written.
- Duplicate destination paths fail the run.
- Writes are restricted to the three website data folders.
- An empty database fails safely rather than clearing website data.
- Deleting a Notion row does not automatically delete its old JSON file; remove website content deliberately through a reviewed repository change.
- Only changed files are written. All changes are committed together once, then Vercel deploys from the Git push.
