import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../src/args.js";
import { buildBody } from "../src/http.js";
import { percentile } from "../src/bench.js";
import { humanBytes, humanMs } from "../src/ui.js";

test("flags and positionals separate cleanly", () => {
  const { flags, positionals } = parseArgs(["get", "api.dev", "-v", "name=z", "--timeout", "5"]);
  assert.equal(flags.verbose, true);
  assert.equal(flags.timeout, "5");
  assert.deepEqual(positionals, ["get", "api.dev", "name=z"]);
});

test("--flag=value inline form works", () => {
  const { flags } = parseArgs(["url", "--output=res.bin", "--bench=10"]);
  assert.equal(flags.output, "res.bin");
  assert.equal(flags.bench, "10");
});

test("unknown flag throws", () => {
  assert.throws(() => parseArgs(["--nope"]), /unknown flag/);
});

test("double dash stops flag parsing", () => {
  const { flags, positionals } = parseArgs(["url", "--", "-v"]);
  assert.equal(flags.verbose, undefined);
  assert.deepEqual(positionals, ["url", "-v"]);
});

test("json body from fields", () => {
  const { body, bodyType } = buildBody({}, { a: "1", n: 2 }, null);
  assert.equal(body, JSON.stringify({ a: "1", n: 2 }));
  assert.equal(bodyType, "application/json");
});

test("form body encodes fields", () => {
  const { body, bodyType } = buildBody({ form: true }, { a: "x y", b: "2" }, null);
  assert.equal(body, "a=x+y&b=2");
  assert.equal(bodyType, "application/x-www-form-urlencoded");
});

test("raw body wins over everything", () => {
  const { body, bodyType } = buildBody({ raw: "hello" }, { ignored: "1" }, "stdin");
  assert.equal(body, "hello");
  assert.equal(bodyType, "text/plain");
});

test("stdin body used when no raw flag", () => {
  const { body, bodyType } = buildBody({}, {}, '{"from":"pipe"}');
  assert.equal(body, '{"from":"pipe"}');
  assert.equal(bodyType, "application/json");
});

test("no body when nothing given", () => {
  const { body } = buildBody({}, {}, null);
  assert.equal(body, null);
});

test("percentiles pick sensible values", () => {
  const sorted = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  assert.equal(percentile(sorted, 50), 50);
  assert.equal(percentile(sorted, 95), 100);
  assert.equal(percentile(sorted, 99), 100);
  assert.equal(percentile([], 50), 0);
  assert.equal(percentile([7], 99), 7);
});

test("byte formatting", () => {
  assert.equal(humanBytes(0), "0 B");
  assert.equal(humanBytes(512), "512 B");
  assert.equal(humanBytes(2048), "2 KB");
  assert.equal(humanBytes(5 * 1024 * 1024), "5 MB");
});

test("time formatting", () => {
  assert.equal(humanMs(42), "42ms");
  assert.equal(humanMs(1500), "1.50s");
});
