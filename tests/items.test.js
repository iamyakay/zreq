import test from "node:test";
import assert from "node:assert/strict";
import { classifyItems, normalizeUrl, substitute, applyVars } from "../src/items.js";

test("headers, query, string and raw fields all classify correctly", () => {
  const { headers, query, fields } = classifyItems([
    "Accept:application/json",
    "page==2",
    "name=zap",
    "count:=5",
    "active:=true",
    "tags:=[1,2]",
  ]);
  assert.equal(headers.Accept, "application/json");
  assert.deepEqual(query, [["page", "2"]]);
  assert.equal(fields.name, "zap");
  assert.equal(fields.count, 5);
  assert.equal(fields.active, true);
  assert.deepEqual(fields.tags, [1, 2]);
});

test("header value can contain equals sign", () => {
  const { headers } = classifyItems(["X-Key:a=b"]);
  assert.equal(headers["X-Key"], "a=b");
});

test("field value can contain colon", () => {
  const { fields } = classifyItems(["note=see:this"]);
  assert.equal(fields.note, "see:this");
});

test("invalid raw json throws a helpful error", () => {
  assert.throws(() => classifyItems(["broken:={oops"]), /valid JSON/);
});

test("unknown item shape throws", () => {
  assert.throws(() => classifyItems(["justtext"]), /don't know/);
});

test("localhost port shorthand", () => {
  assert.equal(normalizeUrl(":3000/api"), "http://localhost:3000/api");
  assert.equal(normalizeUrl(":8080"), "http://localhost:8080");
});

test("scheme defaults", () => {
  assert.equal(normalizeUrl("example.com/x"), "https://example.com/x");
  assert.equal(normalizeUrl("localhost:5000"), "http://localhost:5000");
  assert.equal(normalizeUrl("http://plain.dev"), "http://plain.dev");
});

test("substitute replaces known vars and reports missing ones", () => {
  const missing = new Set();
  const out = substitute("{{base}}/users/{{id}}", { base: "https://x.dev" }, missing);
  assert.equal(out, "https://x.dev/users/{{id}}");
  assert.deepEqual([...missing], ["id"]);
});

test("applyVars runs through url, headers, query and fields", () => {
  const result = applyVars(
    {
      url: "{{base}}/items",
      headers: { Authorization: "Bearer {{token}}" },
      query: [["q", "{{term}}"]],
      fields: { owner: "{{user}}", n: 3 },
    },
    { base: "https://api.dev", token: "t1", term: "cats", user: "zap" },
  );
  assert.equal(result.url, "https://api.dev/items");
  assert.equal(result.headers.Authorization, "Bearer t1");
  assert.deepEqual(result.query, [["q", "cats"]]);
  assert.equal(result.fields.owner, "zap");
  assert.equal(result.fields.n, 3);
  assert.deepEqual(result.missing, []);
});
