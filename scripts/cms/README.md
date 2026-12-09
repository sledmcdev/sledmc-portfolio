# Notion CMS sync

This folder contains the shared Notion-to-JSON sync system for SLEDMC.

## Current rollout

The first adapter syncs the existing Notion **Testamonials** database to
`data/collections/testimonials.json`. It preserves the JSON shape already used
by the site. This is a pilot adapter for the broader `data/` CMS rollout.

The architecture is intentionally split into:
- **Adapters/configuration**: identify Notion data sources and their property mappings.
- **Serializers**: convert Notion rows into each JSON file's existing shape (arrays,
  singleton objects, nested structures, or grouped records).
- **Validation**: reject incomplete or duplicate content before writing.
- **Workflow**: run sync on demand or on a schedule, commit only changed JSON, then
  let the existing Vercel Git integration deploy it.

Do not create a separate GitHub Actions workflow per collection. Extend the shared
sync entry point with additional adapters as each Notion data source is configured.

## Testimonials adapter

Required Notion properties:
- `Name` (title)
- `ID` (text; stable IDs such as `t1`–`t6`)
- `Photo` (text; keep the current site-relative image path)
- `Type` (select: `Employer` or `Candidate`)
- `Position` (text)
- `Company` (text)
- `Testimonial` (text)

The adapter sorts by stable ID, validates required fields and unique IDs, and refuses
to overwrite the JSON if Notion returns no rows.

## GitHub configuration

Add these repository settings before running the workflow:

1. Repository **Settings → Secrets and variables → Actions → Secrets**:
   - `NOTION_TOKEN`: an internal Notion integration token with read access to the
     CMS database. Share the database with that integration in Notion.
2. Repository **Settings → Secrets and variables → Actions → Variables**:
   - `NOTION_TESTIMONIALS_DATABASE_ID`: the database ID for the Testamonials database
     (not the `collection://` data-source URL).

Never put the token in source code, JSON, or chat.

## Run

Open **Actions → Sync Notion CMS → Run workflow**. The workflow also runs hourly.
If the JSON changes, GitHub Actions commits it to the branch that runs the workflow.
Vercel deploys automatically when that commit reaches the connected deployment branch.

## Expanding to all of data/

The complete rollout will add adapters for:
- `data/collections/`: repeatable lists, singleton objects, and grouped collections.
- `data/site/`: site-wide settings and shared content.
- `data/pages/`: per-page sections and metadata.

Before adding an adapter, inspect its target JSON and design the matching Notion schema.
Nested arrays/objects and grouped JSON must use explicit serializers; do not flatten
them into generic text fields. Keep local image paths and the current frontend JSON
contract intact. Deletion and empty-dataset safeguards must remain enabled.
