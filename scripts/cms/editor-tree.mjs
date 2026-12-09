const LIST_ITEM_TYPES = new Set(["bulleted_list_item", "numbered_list_item"]);
const textOf = (block) => (block?.[block.type]?.rich_text || []).map((part) => part.plain_text ?? part.text?.content ?? "").join("");
const childrenOf = (block) => Array.isArray(block?.editorChildren) ? block.editorChildren : [];
// Notion's expandable heading blocks are returned by the API as heading_1/2/3
// with is_toggleable=true, even though ordinary toggles use type="toggle".
// Notion can expose nested toggle headings inside list items as ordinary
// heading blocks (is_toggleable=false). The JSON template still constrains
// their names and required fields, so accept heading blocks as object fields.
const isToggleBlock = (block) => block?.type === "toggle" ||
  /^heading_[1-3]$/.test(block?.type);
const fail = (message, path) => { throw new Error("CMS tree editor " + path + ": " + message); };

function parseScalar(template, block, path) {
  let value;
  if (isToggleBlock(block)) {
    const children = childrenOf(block);
    if (children.some((child) => child.type !== "paragraph")) fail("scalar fields may contain paragraph blocks only.", path);
    value = children.map(textOf).join("\n\n");
  } else value = textOf(block);
  if (typeof template === "string") return value;
  if (typeof template === "boolean") {
    if (value.trim() !== "true" && value.trim() !== "false") fail('expected "true" or "false".', path);
    return value.trim() === "true";
  }
  if (typeof template === "number") {
    if (!value.trim() || !Number.isFinite(Number(value.trim()))) fail("expected a valid finite number.", path);
    return Number(value.trim());
  }
  if (template === null) {
    if (value.trim() !== "null") fail('expected the literal "null".', path);
    return null;
  }
  fail("unsupported scalar template type.", path);
}

function parseObject(template, blocks, path, listItemLabel = "") {
  // Notion may materialize a list item's own label as a paragraph child before
  // its nested field headings. It is presentation text, not an object field.
  // Ignore that duplicate label (and empty spacer paragraphs), but reject all
  // other unexpected non-field blocks.
  const fieldBlocks = blocks.filter((block) => {
    if (block?.type !== "paragraph") return true;
    const paragraphText = textOf(block).trim();
    return paragraphText !== "" && paragraphText !== listItemLabel;
  });
  if (fieldBlocks.some((block) => !isToggleBlock(block))) {
    const unexpected = fieldBlocks.find((block) => !isToggleBlock(block));
    fail("objects must contain toggle blocks or expandable heading blocks, one for each field; found " +
      unexpected.type + (textOf(unexpected).trim() ? ' "' + textOf(unexpected).trim() + '"' : "") + ".", path);
  }
  const byName = new Map();
  for (const block of fieldBlocks) {
    const name = textOf(block).trim();
    if (!name) fail("found a field with an empty name.", path);
    if (byName.has(name)) fail('duplicate field "' + name + '".', path);
    if (!Object.hasOwn(template, name)) fail('unknown field "' + name + '".', path);
    byName.set(name, block);
  }
  const keys = Object.keys(template);
  for (const name of keys) if (!byName.has(name)) fail('missing field "' + name + '".', path);
  return Object.fromEntries(keys.map((name) => [name, parseNode(template[name], byName.get(name), path + "." + name)]));
}

function parseArray(template, blocks, path) {
  if (blocks.some((block) => !LIST_ITEM_TYPES.has(block.type))) fail("arrays must contain bulleted or numbered list items.", path);
  if (!blocks.length) return [];
  if (!Array.isArray(template) || !template.length) {
    fail("cannot infer the item structure from an empty legacy array; keep this document in legacy JSON format until an item template is defined.", path);
  }
  return blocks.map((block, index) => parseNode(template[0], block, path + "[" + index + "]", textOf(block).trim()));
}

function parseNode(template, block, path, listItemLabel = "") {
  if (Array.isArray(template)) return parseArray(template, childrenOf(block), path);
  if (template !== null && typeof template === "object") return parseObject(template, childrenOf(block), path, listItemLabel);
  return parseScalar(template, block, path);
}

/** Parse Notion toggles/lists against the existing JSON shape and types. */
export function parseTreeEditor(blocks, template) {
  const content = blocks.filter((block) => block.type !== "callout" || textOf(block).trim() !== "SLEDMC CMS EDITOR v1");
  if (Array.isArray(template)) return parseArray(template, content, "$");
  if (template !== null && typeof template === "object") return parseObject(template, content, "$");
  fail("the root JSON value must be an object or array.", "$");
}
