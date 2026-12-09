#!/usr/bin/env node

/**
 * Single entry point for the complete Notion CMS sync.
 * Each adapter owns one structured source and output path; the workflow
 * commits all generated JSON files together.
 */

import { spawnSync } from "node:child_process";

const adapters = [
  "scripts/cms/sync-json-documents.mjs",
  "scripts/cms/sync-founder-profile.mjs",
  "scripts/cms/sync-testimonials.mjs",
];

for (const adapter of adapters) {
  console.log(`\n=== Running ${adapter} ===`);
  const result = spawnSync(process.execPath, [adapter], {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("\nAll Notion CMS sources synced successfully.");
