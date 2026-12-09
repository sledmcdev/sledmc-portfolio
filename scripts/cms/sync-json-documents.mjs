#!/usr/bin/env node

/**
 * Export published JSON documents from the Notion CMS JSON Documents data source.
 *
 * Each Notion row maps to one existing JSON file under data/collections,
 * data/pages, or data/site. The four Content Part properties are concatenated
 * in order. The founder and testimonials JSON paths are reserved for their
 * structured Notion database adapters, which run from sync-all.mjs.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

const ROOT = process.cwd();
const TOKEN = process.env.NOTION_TOKEN;
const DATA_SOURCE_ID = (process.env.NOTION_CMS_JSON_DATA_SOURCE_ID ?? "").replace(/^collection:\/\//, "");
const NOTION_VERSION = "2025-09-03";
const PARTS = ["Content Part 1", "Content Part 2", "Content Part 3", "Content Part 4"];
const ALLOWED_PREFIXES = ["data/collections/", "data/pages/", "data/site/"];
const RESERVED_PATHS = new Set([
  "data/collections/founder.json",
  "data/collections/testimonials.json",
]);

if (!TOKEN || !DATA_SOURCE_ID) {
  throw new Error("Missing NOTION_TOKEN or NOTION_CMS_JSON_DATA_SOURCE_ID.");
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

function plainText(property) {
  if (!property) return "";
  const kind = property.type;
  if (kind === "title" || kind === "rich_text") {
    return (property[kind] ?? []).map((part) => part.plain_text ?? part.text?.content ?? "").join("");
  }
  if (kind === "select") return property.select?.name ?? "";
  return "";
}

async function getPublishedDocuments() {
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
      throw new Error("Notion indicated more pages but returned no next_cursor.");
    }
  } while (start_cursor);

  return rows;
}

function normalizeDocument(page) {
  const properties = page.properties ?? {};
  const filePath = plainText(properties["Source File"]).trim();
  const status = plainText(properties.Status);
  if (status !== "Published") return null;
  if (RESERVED_PATHS.has(filePath)) {
    console.log(`Skipping ${filePath}; it is owned by its structured Notion database adapter.`);
    return null;
  }

  if (!ALLOWED_PREFIXES.some((prefix) => filePath.startsWith(prefix))) {
    throw new Error(`Refusing to write a path outside the CMS data folders: ${filePath || "(empty)"}`);
  }
  if (filePath.includes("\\") || filePath.split("/").some((part) => part === "." || part === "..")) {
    throw new Error(`Unsafe CMS file path: ${filePath}`);
  }
  if (!filePath.endsWith(".json")) {
    throw new Error(`CMS source file must end in .json: ${filePath}`);
  }

  const content = PARTS.map((name) => plainText(properties[name])).join("");
  if (!content.trim()) throw new Error(`Published CMS document is empty: ${filePath}`);

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error(`Invalid JSON in Notion document ${filePath}: ${error.message}`);
  }

  const expectedType = Array.isArray(parsed) ? "array" : "object";
  const actualType = plainText(properties["Content Type"]);
  if (actualType !== expectedType) {
    throw new Error(`Content Type mismatch for ${filePath}: property says ${actualType}, JSON is ${expectedType}`);
  }

  return { filePath, content: content.endsWith("\n") ? content : `${content}\n` };
}

async function main() {
  const pages = await getPublishedDocuments();
  const documents = pages.map(normalizeDocument).filter(Boolean);

  if (documents.length === 0) {
    throw new Error("No published CMS JSON documents found; refusing to sync an empty CMS.");
  }

  const seen = new Set();
  for (const document of documents) {
    if (seen.has(document.filePath)) {
      throw new Error(`Duplicate published CMS source file: ${document.filePath}`);
    }
    seen.add(document.filePath);
  }

  let changed = 0;
  for (const document of documents) {
    const output = resolve(ROOT, document.filePath);
    if (!output.startsWith(`${ROOT}${sep}`)) {
      throw new Error(`Resolved output escaped the repository: ${document.filePath}`);
    }

    const current = await readFile(output, "utf8").catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (current === document.content) continue;

    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, document.content, "utf8");
    changed += 1;
    console.log(`Updated ${document.filePath}`);
  }

  console.log(`Processed ${documents.length} published CMS JSON documents; changed ${changed} files.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
