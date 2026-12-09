#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

const ROOT = process.cwd();
const TOKEN = process.env.NOTION_TOKEN;
const DATA_SOURCE_ID = (process.env.NOTION_CMS_JSON_DATA_SOURCE_ID || "431c499e-89f8-8113-8a71-000bb999bdba").replace(/^collection:\/\//, "");
const PARTS = ["Content Part 1", "Content Part 2", "Content Part 3", "Content Part 4"];
const ALLOWED_PREFIXES = ["data/collections/", "data/pages/", "data/site/"];

if (!TOKEN) throw new Error("Missing NOTION_TOKEN.");

async function notionRequest(path, body) {
  const response = await fetch("https://api.notion.com/v1/" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + TOKEN,
      "Notion-Version": "2025-09-03",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error("Notion API " + response.status + ": " + JSON.stringify(payload));
  return payload;
}

async function getAllRows() {
  const rows = [];
  let start_cursor;
  do {
    const page = await notionRequest("data_sources/" + DATA_SOURCE_ID + "/query", {
      page_size: 100,
      ...(start_cursor ? { start_cursor } : {}),
    });
    rows.push(...(page.results || []));
    start_cursor = page.has_more ? page.next_cursor : undefined;
    if (page.has_more && !start_cursor) throw new Error("Notion pagination returned has_more without next_cursor.");
  } while (start_cursor);
  return rows;
}

function propertyText(property) {
  if (!property) return "";
  if (property.type === "title" || property.type === "rich_text") {
    return (property[property.type] || []).map((part) => part.plain_text || part.text?.content || "").join("");
  }
  if (property.type === "select") return property.select?.name || "";
  return "";
}

// Restore the JSON punctuation escaped by the Notion rich-text/Markdown import.
function restoreJsonText(value) {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\\([{}\[\]|_])/g, "$1")
    .replace(/\\(["|_])/g, "$1")
    .trim();
}

function normalizeDocument(page) {
  const properties = page.properties || {};
  const filePath = propertyText(properties["Source File"]).trim();
  if (!ALLOWED_PREFIXES.some((prefix) => filePath.startsWith(prefix))) {
    throw new Error("Refusing to write outside approved CMS folders: " + (filePath || "(empty)"));
  }
  if (filePath.includes("\\") || filePath.split("/").some((part) => part === "." || part === "..") || !filePath.endsWith(".json")) {
    throw new Error("Unsafe or non-JSON CMS path: " + filePath);
  }

  const content = restoreJsonText(PARTS.map((name) => propertyText(properties[name])).join(""));
  if (!content) throw new Error("CMS document is empty: " + filePath);

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error("Invalid JSON in " + filePath + ": " + error.message);
  }

  const actualType = propertyText(properties["Content Type"]).trim().toLowerCase();
  const expectedType = Array.isArray(parsed) ? "array" : "object";
  if (actualType !== expectedType) {
    throw new Error("Content Type mismatch for " + filePath + ": Notion says " + actualType + ", JSON is " + expectedType);
  }
  return { filePath, content: JSON.stringify(parsed, null, 2) + "\n" };
}

function safeOutputPath(filePath) {
  const output = resolve(ROOT, filePath);
  if (!output.startsWith(ROOT + sep)) throw new Error("Resolved output escaped repository: " + filePath);
  return output;
}

async function main() {
  const rows = await getAllRows();
  if (rows.length === 0) throw new Error("CMS JSON Documents is empty; refusing to change website files.");

  // Validate all records and paths before touching any website JSON file.
  const documents = rows.map(normalizeDocument);
  const seenPaths = new Set();
  for (const document of documents) {
    if (seenPaths.has(document.filePath)) throw new Error("Duplicate Source File in Notion: " + document.filePath);
    seenPaths.add(document.filePath);
  }

  let changed = 0;
  for (const document of documents) {
    const output = safeOutputPath(document.filePath);
    const current = await readFile(output, "utf8").catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (current === document.content) continue;
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, document.content, "utf8");
    changed++;
    console.log("Updated " + document.filePath);
  }

  console.log("Read " + rows.length + " Notion CMS rows; updated " + changed + " website JSON files.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
