#!/usr/bin/env node

/**
 * Sync the Notion Testimonials database into data/collections/testimonials.json.
 *
 * This is the first adapter for the shared CMS sync system. Additional data
 * sources should be added as adapters/config entries, not separate workflows.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const ROOT = process.cwd();
const OUTPUT = resolve(ROOT, "data/collections/testimonials.json");
const DATABASE_ID = process.env.NOTION_TESTIMONIALS_DATABASE_ID;
const TOKEN = process.env.NOTION_TOKEN;
const NOTION_VERSION = "2022-06-28";

if (!TOKEN || !DATABASE_ID) {
  throw new Error("Missing NOTION_TOKEN or NOTION_TESTIMONIALS_DATABASE_ID.");
}

async function notionRequest(path, body) {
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
    return (property[property.type] ?? []).map((part) => part.plain_text ?? "").join("");
  }
  if (property.type === "select") return property.select?.name ?? "";
  if (property.type === "url") return property.url ?? "";
  return "";
}

function normalizePage(page) {
  const p = page.properties ?? {};
  const id = textProperty(p, "ID").trim();
  const name = textProperty(p, "Name").trim();
  const type = textProperty(p, "Type").trim().toLowerCase();

  return {
    id,
    photo: textProperty(p, "Photo").trim(),
    type,
    name,
    position: textProperty(p, "Position").trim(),
    company: textProperty(p, "Company").trim(),
    testimonial: textProperty(p, "Testimonial").trim(),
  };
}

async function getAllRows() {
  const rows = [];
  let start_cursor;

  do {
    const result = await notionRequest(`databases/${DATABASE_ID}/query`, {
      page_size: 100,
      ...(start_cursor ? { start_cursor } : {}),
    });
    rows.push(...result.results);
    start_cursor = result.has_more ? result.next_cursor : undefined;
  } while (start_cursor);

  return rows;
}

function validate(records) {
  if (records.length === 0) {
    throw new Error("Notion returned zero testimonials; refusing to overwrite the existing JSON.");
  }

  const seen = new Set();
  for (const item of records) {
    for (const key of ["id", "photo", "type", "name", "position", "company", "testimonial"]) {
      if (!item[key]) throw new Error(`Testimonial ${item.id || item.name || "(unknown)"} is missing "${key}".`);
    }
    if (!["employer", "candidate"].includes(item.type)) {
      throw new Error(`Unsupported testimonial type "${item.type}" for ${item.id}.`);
    }
    if (seen.has(item.id)) throw new Error(`Duplicate testimonial ID: ${item.id}`);
    seen.add(item.id);
  }
}

async function main() {
  const records = (await getAllRows()).map(normalizePage);
  records.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  validate(records);

  // Keep the output contract consumed by the existing React components.
  const next = `${JSON.stringify(records, null, 2)}\\n`;
  const current = await readFile(OUTPUT, "utf8").catch(() => null);
  if (current === next) {
    console.log("Testimonials are already up to date.");
    return;
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, next, "utf8");
  console.log(`Updated ${records.length} testimonials in data/collections/testimonials.json.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
