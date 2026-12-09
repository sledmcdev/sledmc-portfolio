#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { parseTreeEditor } from "./editor-tree.mjs";

const ROOT = process.cwd();
const TOKEN = process.env.NOTION_TOKEN;
const DATA_SOURCE_ID = (process.env.NOTION_CMS_JSON_DATA_SOURCE_ID || "431c499e-89f8-8113-8a71-000bb999bdba").replace(/^collection:\/\//, "");
const PARTS = ["Content Part 1", "Content Part 2", "Content Part 3", "Content Part 4"];
const ALLOWED_PREFIXES = ["data/collections/", "data/pages/", "data/site/"];

if (!TOKEN) throw new Error("Missing NOTION_TOKEN.");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let nextNotionRequestAt = 0;
async function waitForNotionRequestSlot() {
  const now = Date.now();
  const waitMs = Math.max(0, nextNotionRequestAt - now);
  nextNotionRequestAt = Math.max(now, nextNotionRequestAt) + 350;
  if (waitMs) await sleep(waitMs);
}

async function notionRequest(method, path, body) {
  const maxAttempts = 6;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await waitForNotionRequestSlot();
    const response = await fetch("https://api.notion.com/v1/" + path, {
      method,
      headers: {
        Authorization: "Bearer " + TOKEN,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json();
    if (response.ok) return payload;

    if (response.status === 429 && attempt < maxAttempts) {
      const retryAfter = Number(payload.additional_data?.retry_after || response.headers.get("retry-after"));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(1000 * (2 ** (attempt - 1)), 30000);
      const jitterMs = Math.floor(Math.random() * 1000);
      console.warn("Notion rate limited " + method + " " + path + "; retrying in " + Math.ceil((waitMs + jitterMs) / 1000) + "s (attempt " + (attempt + 1) + "/" + maxAttempts + ").");
      await sleep(waitMs + jitterMs);
      continue;
    }
    throw new Error("Notion API " + response.status + ": " + JSON.stringify(payload));
  }
  throw new Error("Notion API request exhausted retries: " + method + " " + path);
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

async function getAllRows() {
  const rows = [];
  let start_cursor;
  do {
    const page = await notionRequest("POST", "data_sources/" + DATA_SOURCE_ID + "/query", {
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

function restoreJsonText(value) {
  return value
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/\\([^\w\s])/g, "$1")
    .replace(/\\(["|_])/g, "$1")
    .trim();
}
async function getPageBlocks(pageId) {
  const blocks = [];
  let cursor;
  do {
    const result = await notionRequest("GET", "blocks/" + pageId + "/children?page_size=100" + (cursor ? "&start_cursor=" + encodeURIComponent(cursor) : ""));
    const current = result.results || [];
    for (const block of current) {
      if (block.has_children) block.editorChildren = await getPageBlocks(block.id);
    }
    blocks.push(...current);
    cursor = result.has_more ? result.next_cursor : undefined;
    if (result.has_more && !cursor) throw new Error("Notion block pagination returned has_more without next_cursor.");
  } while (cursor);
  return blocks;
}

async function founderEditorJson(page) {
  const blocks = await getPageBlocks(page.id);
  const result = {};
  let currentField = null;
  for (const block of blocks) {
    if (block.has_children) throw new Error("Nested blocks are not supported in founder editor yet; refusing to sync.");
    if (block.type === "heading_1") continue;
    if (block.type === "heading_2" || block.type === "heading_3") {
      const heading = (block[block.type].rich_text || []).map((part) => part.plain_text || part.text?.content || "").join("").trim().toLowerCase();
      const field = ({ name: "name", designation: "designation", "founder message": "message", message: "message", philosophy: "philosophy" })[heading];
      if (!field) throw new Error("Unknown Founder Profile editor heading: " + heading);
      if (Object.hasOwn(result, field)) throw new Error("Duplicate Founder Profile editor field: " + field);
      result[field] = "";
      currentField = field;
      continue;
    }
    if (block.type === "paragraph") {
      const value = (block.paragraph.rich_text || []).map((part) => part.plain_text || part.text?.content || "").join("");
      if (!value.trim()) continue;
      if (!currentField) {
        const isEditorInstructions =
          value.trim() === "Edit the text under each heading below. Keep all four headings unchanged. You can write normally; you do not need to edit JSON. The original JSON properties remain untouched as a fallback.";
        if (isEditorInstructions) continue;
        throw new Error("Founder Profile editor text appears before its field heading.");
      }
      result[currentField] = result[currentField] ? result[currentField] + "\n\n" + value : value;
      continue;
    }
    throw new Error("Unsupported block type in Founder Profile editor: " + block.type);
  }
  for (const field of ["name", "designation", "message", "philosophy"]) {
    if (typeof result[field] !== "string" || !result[field].trim()) throw new Error("Founder Profile editor is missing required field: " + field);
  }
  return result;
}

async function normalizeDocument(page) {
  const properties = page.properties || {};
  const filePath = propertyText(properties["Source File"]).trim();
  if (!ALLOWED_PREFIXES.some((prefix) => filePath.startsWith(prefix))) {
    throw new Error("Refusing to write outside approved CMS folders: " + (filePath || "(empty)"));
  }
  if (filePath.includes("\\") || filePath.split("/").some((part) => part === "." || part === "..") || !filePath.endsWith(".json")) {
    throw new Error("Unsafe or non-JSON CMS path: " + filePath);
  }

  const editorFormat = propertyText(properties["Editor Format"]).trim() || "legacy-json";
  let template;
  let parsed;

  if (editorFormat === "founder-v1") {
    if (filePath !== "data/collections/founder.json") throw new Error("founder-v1 editor can only publish data/collections/founder.json.");
    // Keep the original founder-v1 fallback independent: older rows may have
    // rich-text-split JSON properties that are not needed by this editor.
    parsed = await founderEditorJson(page);
  } else if (editorFormat === "tree-v1" || editorFormat === "legacy-json") {
    const content = restoreJsonText(PARTS.map((name) => propertyText(properties[name])).join(""));
    if (!content) throw new Error("CMS document is empty: " + filePath);
    try {
      template = JSON.parse(content);
    } catch (error) {
      throw new Error("Invalid fallback JSON in " + filePath + ": " + error.message);
    }
    if (editorFormat === "tree-v1") {
      try {
        parsed = parseTreeEditor(await getPageBlocks(page.id), template);
      } catch (error) {
        throw new Error("Failed to parse " + filePath + " (Notion page " + page.id + "): " + error.message);
      }
    } else {
      parsed = template;
    }
  } else {
    throw new Error("Unsupported Editor Format for " + filePath + ": " + editorFormat);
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

  // Keep Notion block reads below the API's burst threshold; each document may
  // recursively fetch several child-block pages. notionRequest also retries 429s.
  const documents = await mapWithConcurrency(rows, 3, normalizeDocument);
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
