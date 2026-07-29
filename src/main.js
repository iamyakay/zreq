import fs from "node:fs";
import { parseArgs } from "./args.js";
import { classifyItems, normalizeUrl, applyVars } from "./items.js";
import { send, buildBody } from "./http.js";
import { benchmark } from "./bench.js";
import {
  loadEnvs,
  saveEnvs,
  activeVars,
  loadSaved,
  saveSaved,
  appendHistory,
  readHistory,
} from "./store.js";
import { c, setColor, statusColor, humanBytes, humanMs, prettyJson } from "./ui.js";
import { helpText } from "./help.js";

export const VERSION = "1.0.0";

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

export async function main(argv) {
  if (argv.length === 0) {
    process.stdout.write(helpText());
    return;
  }

  const { flags, positionals } = parseArgs(argv);

  if (flags.noColor || flags.json) {
    setColor(false);
  }
  if (flags.help) {
    process.stdout.write(helpText());
    return;
  }
  if (flags.version) {
    process.stdout.write(`zreq ${VERSION}\n`);
    return;
  }

  const command = (positionals[0] || "").toLowerCase();

  if (command === "env") {
    return envCommand(positionals.slice(1));
  }
  if (command === "save") {
    return saveCommand(positionals.slice(1), argv);
  }
  if (command === "run") {
    return runCommand(positionals.slice(1), flags);
  }
  if (command === "ls") {
    return listCommand();
  }
  if (command === "rm") {
    return removeCommand(positionals.slice(1));
  }
  if (command === "history") {
    return historyCommand();
  }

  let method = null;
  let rest = positionals;
  if (METHODS.has(command.toUpperCase())) {
    method = command.toUpperCase();
    rest = positionals.slice(1);
  }

  if (rest.length === 0) {
    throw new Error("no URL given, run zreq --help");
  }

  await performRequest(method, rest[0], rest.slice(1), flags);
}

async function performRequest(method, urlArg, itemTokens, flags) {
  const vars = activeVars();
  const { headers, query, fields } = classifyItems(itemTokens);

  const stdinBody = await readStdin();
  const { body, bodyType } = buildBody(flags, fields, stdinBody);

  const resolved = applyVars({ url: urlArg, headers, query, fields }, vars);
  if (resolved.missing.length > 0) {
    process.stderr.write(
      c.yellow(`warning: unset variable${resolved.missing.length > 1 ? "s" : ""}: ${resolved.missing.join(", ")} (set with zreq env set)\n`),
    );
  }

  let finalBody = body;
  if (body != null && stdinBody == null && flags.raw == null && !flags.form) {
    finalBody = JSON.stringify(resolved.fields);
  }

  const request = {
    method: method || (finalBody != null ? "POST" : "GET"),
    url: normalizeUrl(resolved.url),
    headers: resolved.headers,
    query: resolved.query,
    body: finalBody,
    bodyType,
  };

  const options = {
    version: VERSION,
    timeout: flags.timeout ? Number(flags.timeout) : 30,
    auth: flags.auth,
    bearer: flags.bearer,
    insecure: Boolean(flags.insecure),
    noFollow: Boolean(flags.noFollow),
  };
  if (!Number.isFinite(options.timeout) || options.timeout <= 0) {
    throw new Error("timeout must be a positive number of seconds");
  }

  if (flags.bench != null) {
    const count = Number(flags.bench);
    const concurrency = flags.concurrency ? Number(flags.concurrency) : 1;
    if (!Number.isInteger(count) || count < 1) {
      throw new Error("-b needs a positive number of requests");
    }
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new Error("-c needs a positive concurrency");
    }
    process.stdout.write(`${await benchmark(request, options, count, concurrency)}\n`);
    return;
  }

  const response = await send(request, options);

  appendHistory({
    ts: new Date().toISOString(),
    method: request.method,
    url: request.url,
    status: response.status,
    ms: Math.round(response.elapsedMs),
  });

  render(response, flags);

  if (!response.ok && response.status >= 400) {
    process.exitCode = 0;
  }
}

function render(response, flags) {
  const contentType = headerValue(response.headers, "content-type") || "";
  const isJson = /\bjson\b/i.test(contentType);
  const looksText =
    isJson || /^text\//i.test(contentType) || /(xml|javascript|urlencoded|svg)/i.test(contentType) || contentType === "";

  if (flags.json) {
    let parsedBody = null;
    const text = response.buffer.toString("utf8");
    if (isJson) {
      try {
        parsedBody = JSON.parse(text);
      } catch {}
    }
    const out = {
      status: response.status,
      ok: response.ok,
      timeMs: Math.round(response.elapsedMs),
      size: response.buffer.length,
      url: response.finalUrl,
      headers: Object.fromEntries(response.headers),
      body: parsedBody ?? (looksText ? text : response.buffer.toString("base64")),
    };
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    return;
  }

  if (flags.verbose) {
    process.stdout.write(`${c.dim(`> ${response.method} ${response.finalUrl}`)}\n`);
    for (const [key, value] of Object.entries(response.sentHeaders)) {
      process.stdout.write(`${c.dim(`> ${key}: ${value}`)}\n`);
    }
    if (response.sentBody) {
      process.stdout.write(`${c.dim(`> ${truncate(String(response.sentBody), 500)}`)}\n`);
    }
    process.stdout.write("\n");
  }

  if (!flags.quiet) {
    const paint = statusColor(response.status);
    const statusLabel = response.statusText ? ` ${paint(response.statusText)}` : "";
    const line = `${c.bold(paint(`HTTP ${response.status}`))}${statusLabel}  ${c.dim(humanMs(response.elapsedMs))}  ${c.dim(humanBytes(response.buffer.length))}`;
    process.stdout.write(`${line}\n`);
  }

  if (flags.include || flags.verbose) {
    for (const [key, value] of response.headers) {
      process.stdout.write(`${c.cyan(key)}${c.dim(":")} ${value}\n`);
    }
    process.stdout.write("\n");
  }

  if (flags.output) {
    fs.writeFileSync(flags.output, response.buffer);
    process.stdout.write(`saved ${humanBytes(response.buffer.length)} to ${flags.output}\n`);
    return;
  }

  if (response.buffer.length === 0) {
    return;
  }

  if (isJson) {
    const text = response.buffer.toString("utf8");
    try {
      process.stdout.write(`${prettyJson(JSON.parse(text))}\n`);
      return;
    } catch {}
  }

  if (looksText) {
    const text = response.buffer.toString("utf8");
    process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
    return;
  }

  process.stdout.write(
    `${c.dim(`binary response (${contentType || "unknown type"}, ${humanBytes(response.buffer.length)}), use -o file to save it`)}\n`,
  );
}

function headerValue(headers, name) {
  const found = headers.find(([key]) => key.toLowerCase() === name);
  return found ? found[1] : null;
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

async function readStdin() {
  if (process.stdin.isTTY) {
    return null;
  }
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text.length > 0 ? text : null;
}

function envCommand(args) {
  const data = loadEnvs();
  const sub = (args[0] || "show").toLowerCase();

  if (sub === "show") {
    process.stdout.write(`${c.bold("active:")} ${data.active}\n`);
    const vars = data.envs[data.active];
    const keys = Object.keys(vars);
    if (keys.length === 0) {
      process.stdout.write(c.dim("  no variables, add one with: zreq env set key value\n"));
    }
    for (const key of keys) {
      process.stdout.write(`  ${c.cyan(key)} = ${vars[key]}\n`);
    }
    return;
  }

  if (sub === "list") {
    for (const name of Object.keys(data.envs)) {
      const marker = name === data.active ? c.green("* ") : "  ";
      process.stdout.write(`${marker}${name} ${c.dim(`(${Object.keys(data.envs[name]).length} vars)`)}\n`);
    }
    return;
  }

  if (sub === "use") {
    const name = args[1];
    if (!name) {
      throw new Error("usage: zreq env use <name>");
    }
    data.envs[name] ||= {};
    data.active = name;
    saveEnvs(data);
    process.stdout.write(`switched to env ${c.bold(name)}\n`);
    return;
  }

  if (sub === "set") {
    const key = args[1];
    const value = args.slice(2).join(" ");
    if (!key || value === "") {
      throw new Error("usage: zreq env set <key> <value>");
    }
    data.envs[data.active][key] = value;
    saveEnvs(data);
    process.stdout.write(`${c.cyan(key)} set in ${data.active}\n`);
    return;
  }

  if (sub === "del") {
    const key = args[1];
    if (!key) {
      throw new Error("usage: zreq env del <key>");
    }
    delete data.envs[data.active][key];
    saveEnvs(data);
    process.stdout.write(`${key} removed from ${data.active}\n`);
    return;
  }

  if (sub === "rm") {
    const name = args[1];
    if (!name) {
      throw new Error("usage: zreq env rm <name>");
    }
    if (!data.envs[name]) {
      throw new Error(`no env named ${name}`);
    }
    delete data.envs[name];
    if (data.active === name) {
      data.active = Object.keys(data.envs)[0] || "default";
      data.envs[data.active] ||= {};
    }
    saveEnvs(data);
    process.stdout.write(`env ${name} removed\n`);
    return;
  }

  throw new Error(`unknown env command "${sub}", try show, list, use, set, del or rm`);
}

function saveCommand(args, argv) {
  const name = args[0];
  if (!name || args.length < 2) {
    throw new Error("usage: zreq save <name> [method] <url> [items...]");
  }
  if (/[^\w.-]/.test(name)) {
    throw new Error("names can only use letters, numbers, dots, dashes and underscores");
  }
  const nameIndex = argv.indexOf("save") + 1;
  const tokens = argv.slice(nameIndex + 1);
  if (tokens.length === 0) {
    throw new Error("nothing to save after the name");
  }
  const saved = loadSaved();
  saved[name] = { tokens, savedAt: new Date().toISOString() };
  saveSaved(saved);
  process.stdout.write(`saved ${c.bold(name)}, replay it with: zreq run ${name}\n`);
}

async function runCommand(args, flags) {
  const name = args[0];
  if (!name) {
    throw new Error("usage: zreq run <name> [extra items...]");
  }
  const saved = loadSaved();
  const entry = saved[name];
  if (!entry) {
    const names = Object.keys(saved);
    throw new Error(`no saved request named ${name}${names.length ? `, you have: ${names.join(", ")}` : ""}`);
  }
  const merged = [...entry.tokens, ...args.slice(1)];
  const { flags: savedFlags, positionals } = parseArgs(merged);
  const combinedFlags = { ...savedFlags, ...flags };

  const command = (positionals[0] || "").toUpperCase();
  let method = null;
  let rest = positionals;
  if (METHODS.has(command)) {
    method = command;
    rest = positionals.slice(1);
  }
  if (rest.length === 0) {
    throw new Error(`saved request ${name} has no URL`);
  }
  await performRequest(method, rest[0], rest.slice(1), combinedFlags);
}

function listCommand() {
  const saved = loadSaved();
  const names = Object.keys(saved);
  if (names.length === 0) {
    process.stdout.write(c.dim("no saved requests yet, create one with: zreq save <name> get <url>\n"));
    return;
  }
  for (const name of names) {
    process.stdout.write(`${c.bold(name)}  ${c.dim(saved[name].tokens.join(" "))}\n`);
  }
}

function removeCommand(args) {
  const name = args[0];
  if (!name) {
    throw new Error("usage: zreq rm <name>");
  }
  const saved = loadSaved();
  if (!saved[name]) {
    throw new Error(`no saved request named ${name}`);
  }
  delete saved[name];
  saveSaved(saved);
  process.stdout.write(`removed ${name}\n`);
}

function historyCommand() {
  const entries = readHistory(20);
  if (entries.length === 0) {
    process.stdout.write(c.dim("no history yet\n"));
    return;
  }
  for (const entry of entries) {
    const paint = statusColor(entry.status);
    const time = entry.ts?.replace("T", " ").slice(0, 19) || "";
    process.stdout.write(
      `${c.dim(time)}  ${paint(String(entry.status))}  ${c.bold(entry.method.padEnd(6))} ${entry.url}  ${c.dim(`${entry.ms}ms`)}\n`,
    );
  }
}
