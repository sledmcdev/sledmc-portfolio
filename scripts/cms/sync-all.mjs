#!/usr/bin/env node

/**
 * Single entry point for the complete Notion CMS sync.
 * Each adapter retains its own Notion schema/API handling, while the workflow
 * runs both under one step and commits their outputs together.
 */

import { spawnSync } from "node:child_process";

const adapters = [
  "scripts/cms/sync-json-documents.mjs",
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
