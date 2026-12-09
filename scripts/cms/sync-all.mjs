#!/usr/bin/env node

/**
 * Unified SLEDMC Notion CMS publisher.
 *
 * Reads every supported Notion source, validates every output in memory, then
 * writes the existing website JSON contracts. GitHub Actions makes one commit
 * after this script succeeds; any source failure prevents a partial commit.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

const ROOT = process.cwd();
const TOKEN = process.env.NOTION_TOKEN;
const NOTION_VERSION = "2025-09-03";
const SOURCES = {
  documents: (process.env.NOTION_CMS_JSON_DATA_SOURCE_ID ?? "431c499e-89f8-8113-8a71-000bb999bdba").replace(/^collection:\/\//, ""),
  founder: (process.env.NOTION_FOUNDER_PROFILE_DATA_SOURCE_ID ?? "431c499e-89f8-81a7-8887-000b9de82956").replace(/^collection:\/\//, ""),
  testimonials: "431c499e-89f8-80f5-b5c0-000bf21fb61b",
};
const PARTS = ["Content Part 1", "Content Part 2", "Content Part 3", "Content Part 4"];
const ALLOWED_PREFIXES = ["data/collections/", "data/pages/", "data/site/"];
const RESERVED_PATHS = new Set(["data/collections/testimonials.json", "data/collections/founder.json"]);

if (!TOKEN || !SOURCES.documents) {
  throw new Error("Missing NOTION_TOKEN or NOTION_CMS_JSON_DATA_SOURCE_ID.");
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
  if (!response.ok) throw new Error(`Notion API ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

async function getAllRows(dataSourceId) {
  const rows = [];
  let start_cursor;
  do {
    const page = await notionRequest(`data_sources/${dataSourceId}/query`, {
      page_size: 100,
      ...(start_cursor ? { start_cursor } : {}),
    });
    rows.push(...(page.results ?? []));
    start_cursor = page.has_more ? page.next_cursor : undefined;
    if (page.has_more && !start_cursor) throw new Error("Notion pagination returned has_more without next_cursor.");
  } while (start_cursor);
  return rows;
}

function propertyText(property) {
  if (!property) return "";
  if (property.type === "title" || property.type === "rich_text") {
    return (property[property.type] ?? []).map((part) => part.plain_text ?? part.text?.content ?? "").join("");
  }
  if (property.type === "select" || property.type === "status") return property[property.type]?.name ?? "";
  if (property.type === "url") return property.url ?? "";
  return "";
}

function isPublished(page) {
  return propertyText(page.properties?.Status).trim().toLowerCase() === "published";
}

function normalizeDocument(page) {
  const properties = page.properties ?? {};
  const filePath = propertyText(properties["Source File"]).trim();
  if (RESERVED_PATHS.has(filePath)) return null;
  if (!ALLOWED_PREFIXES.some((prefix) => filePath.startsWith(prefix))) {
    throw new Error(`Refusing to write a path outside approved CMS folders: ${filePath || "(empty)"}`);
  }
  if (filePath.includes("\\") || filePath.split("/").some((part) => part === "." || part === "..")) {
    throw new Error(`Unsafe CMS file path: ${filePath}`);
  }
  if (!filePath.endsWith(".json")) throw new Error(`CMS source file must end in .json: ${filePath}`);

  const content = PARTS.map((name) => propertyText(properties[name])).join("");
  if (!content.trim()) throw new Error(`Published CMS document is empty: ${filePath}`);

  let parsed;
  try { parsed = JSON.parse(content); }
  catch (error) { throw new Error(`Invalid JSON in ${filePath}: ${error.message}`); }

  const actualType = propertyText(properties["Content Type"]);
  const expectedType = Array.isArray(parsed) ? "array" : "object";
  if (actualType !== expectedType) {
    throw new Error(`Content Type mismatch for ${filePath}: Notion says ${actualType}, JSON is ${expectedType}`);
  }
  return { filePath, content: content.endsWith("\n") ? content : `${content}\n` };
}

function normalizeFounder(page) {
  const p = page.properties ?? {};
  return {
    name: propertyText(p.Name).trim(),
    designation: propertyText(p.Designation).trim(),
    message: propertyText(p.Message).trim().replace(/<br\\s*\\/>/g, "\n\n"),
    philosophy: propertyText(p.Philosophy).trim(),
  };
}

function normalizeTestimonial(page) {
  const p = page.properties ?? {};
  return {
    id: propertyText(p.ID ?? p["userDefined:ID"]).trim(),
    photo: propertyText(p.Photo).trim(),
    type: propertyText(p.Type).trim().toLowerCase(),
    name: propertyText(p.Name).trim(),
    position: propertyText(p.Position).trim(),
    company: propertyText(p.Company).trim(),
    testimonial: propertyText(p.Testimonial).trim(),
  };
}

function validateNonEmpty(value, fields, label) {
  for (const key of fields) {
    if (!value[key]) throw new Error(`${label} is missing required field "${key}".`);
  }
}

function safeOutputPath(filePath) {
  const output = resolve(ROOT, filePath);
  if (!output.startsWith(`${ROOT}${sep}`)) throw new Error(`Resolved output escaped repository: ${filePath}`);
  return output;
}

async function writeIfChanged(filePath, content) {
  const output = safeOutputPath(filePath);
  const current = await readFile(output, "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (current === content) return false;
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, content, "utf8");
  console.log(`Updated ${filePath}`);
  return true;
}

async function main() {
  // Read and validate all sources before touching any website JSON file.
  const [documentPages, founderPages, testimonialPages] = await Promise.all([
    getAllRows(SOURCES.documents),
    getAllRows(SOURCES.founder),
    getAllRows(SOURCES.testimonials),
  ]);

  const documents = documentPages.filter(isPublished).map(normalizeDocument).filter(Boolean);
  const seenPaths = new Set();
  for (const document of documents) {
    if (seenPaths.has(document.filePath)) throw new Error(`Duplicate published CMS source file: ${document.filePath}`);
    seenPaths.add(document.filePath);
  }

  const publishedFounders = founderPages.filter(isPublished);
  let founderOutput = null;
  if (publishedFounders.length > 1) throw new Error(`Expected at most one Published Founder Profile, found ${publishedFounders.length}.`);
  if (publishedFounders.length === 1) {
    founderOutput = normalizeFounder(publishedFounders[0]);
    validateNonEmpty(founderOutput, ["name", "designation", "message", "philosophy"], "Founder Profile");
  }

  const testimonials = testimonialPages.filter(isPublished).map(normalizeTestimonial);
  if (testimonials.length > 0) {
    const seenIds = new Set();
    for (const item of testimonials) {
      validateNonEmpty(item, ["id", "photo", "type", "name", "position", "company", "testimonial"], "Testimonial");
      if (!["employer", "candidate"].includes(item.type)) throw new Error(`Unsupported testimonial type "${item.type}" for ${item.id}.`);
      if (seenIds.has(item.id)) throw new Error(`Duplicate testimonial ID: ${item.id}`);
      seenIds.add(item.id);
    }
    testimonials.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  }

  // Apply outputs only after every source has passed validation. Empty sources
  // are deliberately no-ops to protect existing production content.
  let changed = 0;
  for (const document of documents) {
    if (await writeIfChanged(document.filePath, document.content)) changed++;
  }
  if (founderOutput && await writeIfChanged("data/collections/founder.json", `${JSON.stringify(founderOutput, null, 2)}\n`)) changed++;
  if (testimonials.length > 0 && await writeIfChanged("data/collections/testimonials.json", `${JSON.stringify(testimonials, null, 2)}\n`)) changed++;

  console.log([
    `Published CMS JSON documents: ${documents.length}`,
    `Published founder profiles: ${publishedFounders.length}`,
    `Published testimonials: ${testimonials.length}`,
    `Changed files: ${changed}`,
  ].join(" | "));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
