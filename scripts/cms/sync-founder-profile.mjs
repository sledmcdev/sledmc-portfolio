#!/usr/bin/env node

/**
 * Sync the structured Notion Founder Profile database into
 * data/collections/founder.json.
 *
 * This database is the editable source for founder profile fields. The generic
 * CMS JSON Documents adapter deliberately skips founder.json to avoid two
 * Notion sources competing to write the same file.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const ROOT = process.cwd();
const OUTPUT = resolve(ROOT, "data/collections/founder.json");
const DATA_SOURCE_ID =
  process.env.NOTION_FOUNDER_PROFILE_DATA_SOURCE_ID ??
  "431c499e-89f8-81a7-8887-000b9de82956";
const TOKEN = process.env.NOTION_TOKEN;
const NOTION_VERSION = "2025-09-03";

if (!TOKEN || !DATA_SOURCE_ID) {
  throw new Error("Missing NOTION_TOKEN or NOTION_FOUNDER_PROFILE_DATA_SOURCE_ID.");
}

async function queryNotion(path, body) {
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(`Notion API ${response.status}: ${JSON.stringify(payload)}`);
  }
  return payload;
}

function textProperty(properties, name) {
  const property = properties[name];
  if (!property) return "";
  if (property.type === "title" || property.type === "rich_text") {
    return (property[property.type] ?? [])
      .map((part) => part.plain_text ?? part.text?.content ?? "")
      .join("");
  }
  return "";
}

async function getAllRows() {
  const rows = [];
  let start_cursor;

  do {
    const page = await queryNotion(`data_sources/${DATA_SOURCE_ID}/query`, {
      page_size: 100,
      ...(start_cursor ? { start_cursor } : {}),
    });
    rows.push(...(page.results ?? []));
    start_cursor = page.has_more ? page.next_cursor : undefined;
    if (page.has_more && !start_cursor) {
      throw new Error("Notion indicated more Founder Profile rows but returned no next_cursor.");
    }
  } while (start_cursor);

  return rows;
}

function normalizeProfile(page) {
  const properties = page.properties ?? {};
  return {
    name: textProperty(properties, "Name").trim(),
    designation: textProperty(properties, "Designation").trim(),
    message: textProperty(properties, "Message").trim(),
    philosophy: textProperty(properties, "Philosophy").trim(),
  };
}

function validateProfile(rows) {
  if (rows.length !== 1) {
    throw new Error(
      `Expected exactly one active Founder Profile row, received ${rows.length}; refusing to overwrite founder.json.`,
    );
  }

  const profile = normalizeProfile(rows[0]);
  for (const key of ["name", "designation", "message", "philosophy"]) {
    if (!profile[key]) {
      throw new Error(`Founder Profile is missing required field "${key}".`);
    }
  }
  return profile;
}

async function main() {
  const profile = validateProfile(await getAllRows());
  const next = `${JSON.stringify(profile, null, 2)}\n`;
  const current = await readFile(OUTPUT, "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });

  if (current === next) {
    console.log("Founder profile is already up to date.");
    return;
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, next, "utf8");
  console.log(`Updated founder profile for "${profile.name}" in data/collections/founder.json.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
