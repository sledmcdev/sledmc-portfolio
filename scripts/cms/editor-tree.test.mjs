import test from "node:test";
import assert from "node:assert/strict";
import { parseTreeEditor } from "./editor-tree.mjs";
const rt = (value) => [{ type: "text", plain_text: value }];
const p = (value) => ({ type: "paragraph", paragraph: { rich_text: rt(value) } });
const t = (name, editorChildren = []) => ({ type: "toggle", toggle: { rich_text: rt(name) }, editorChildren });
const b = (value, editorChildren = []) => ({ type: "bulleted_list_item", bulleted_list_item: { rich_text: rt(value) }, editorChildren });

test("nested objects, object arrays, strings, booleans, and numbers", () => {
  const template = { name: "Old", enabled: false, count: 2, profile: { role: "Old" }, tags: ["old"], items: [{ id: "old", active: false }] };
  const blocks = [
    t("name", [p("New")]), t("enabled", [p("true")]), t("count", [p("12")]),
    t("profile", [t("role", [p("Lead")])]), t("tags", [b("one"), b("two")]),
    t("items", [b("first", [t("id", [p("a")]), t("active", [p("true")])]), b("second", [t("id", [p("b")]), t("active", [p("false")])])]),
  ];
  assert.deepEqual(parseTreeEditor(blocks, template), {
    name: "New", enabled: true, count: 12, profile: { role: "Lead" }, tags: ["one", "two"],
    items: [{ id: "a", active: true }, { id: "b", active: false }],
  });
});
test("root arrays", () => assert.deepEqual(parseTreeEditor([b("A"), b("B")], ["old"]), ["A", "B"]));
test("empty arrays and objects", () => assert.deepEqual(parseTreeEditor([t("tags"), t("settings")], { tags: [], settings: {} }), { tags: [], settings: {} }));
test("rejects missing, duplicate, and unknown fields", () => {
  assert.throws(() => parseTreeEditor([], { title: "" }), /missing field "title"/);
  assert.throws(() => parseTreeEditor([t("title", [p("A")]), t("title", [p("B")])], { title: "" }), /duplicate field "title"/);
  assert.throws(() => parseTreeEditor([t("other", [p("A")])], { title: "" }), /unknown field "other"/);
});
test("rejects malformed types and arrays without a shape template", () => {
  assert.throws(() => parseTreeEditor([t("enabled", [p("yes")])], { enabled: false }), /expected "true" or "false"/);
  assert.throws(() => parseTreeEditor([t("items", [b("new")])], { items: [] }), /cannot infer the item structure/);
});

test("accepts Notion expandable heading blocks as object fields", () => {
  const heading = (name, value) => ({
    type: "heading_2",
    heading_2: { rich_text: rt(name), is_toggleable: true },
    editorChildren: [p(value)],
  });
  assert.deepEqual(parseTreeEditor([
    heading("name", "Updated"),
    heading("enabled", "true"),
  ], { name: "Old", enabled: false }), { name: "Updated", enabled: true });
});

test("accepts nested expandable heading blocks", () => {
  const heading = (name, children) => ({
    type: "heading_3",
    heading_3: { rich_text: rt(name), is_toggleable: true },
    editorChildren: children,
  });
  assert.deepEqual(parseTreeEditor([
    heading("profile", [heading("role", [p("Lead")])]),
  ], { profile: { role: "Old" } }), { profile: { role: "Lead" } });
});

test("accepts nested headings exposed without toggleable metadata inside object-array items", () => {
  const heading = (name, value) => ({
    type: "heading_2",
    heading_2: { rich_text: rt(name), is_toggleable: false },
    editorChildren: [p(value)],
  });
  const item = b("Recruitment Agencies", [
    heading("title", "Recruitment Agencies"),
    heading("desc", "Partner with us."),
  ]);
  assert.deepEqual(parseTreeEditor([
    t("items", [item]),
  ], { items: [{ title: "", desc: "" }] }), {
    items: [{ title: "Recruitment Agencies", desc: "Partner with us." }],
  });
});

test("ignores Notion's empty paragraph before nested object-array field toggles", () => {
  const emptyParagraph = { type: "paragraph", paragraph: { rich_text: [] } };
  const item = b("First item", [
    emptyParagraph,
    t("title", [p("First item")]),
    t("body", [p("Description")]),
  ]);
  assert.deepEqual(parseTreeEditor([
    t("items", [item]),
  ], { items: [{ title: "", body: "" }] }), {
    items: [{ title: "First item", body: "Description" }],
  });
});


test("ignores a paragraph that repeats its object-array list item label", () => {
  const item = b("First item", [
    p("First item"),
    t("title", [p("First item")]),
    t("body", [p("Description")]),
  ]);
  assert.deepEqual(parseTreeEditor([
    t("items", [item]),
  ], { items: [{ title: "", body: "" }] }), {
    items: [{ title: "First item", body: "Description" }],
  });
});
