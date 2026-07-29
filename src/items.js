import fs from "node:fs";

export function classifyItems(items) {
  const headers = {};
  const query = [];
  const fields = {};
  const rawFields = {};

  for (const item of items) {
    const eqEq = item.indexOf("==");
    const colonEq = item.indexOf(":=");
    const eq = item.indexOf("=");
    const colon = item.indexOf(":");

    if (eqEq > 0 && (colon === -1 || eqEq <= colon)) {
      query.push([item.slice(0, eqEq), item.slice(eqEq + 2)]);
      continue;
    }

    if (colonEq > 0 && (eq === -1 || colonEq < eq)) {
      const key = item.slice(0, colonEq);
      const raw = item.slice(colonEq + 2);
      try {
        rawFields[key] = JSON.parse(raw);
      } catch {
        throw new Error(`invalid JSON in "${item}", value after := must be valid JSON`);
      }
      continue;
    }

    if (colon > 0 && (eq === -1 || colon < eq)) {
      headers[item.slice(0, colon)] = item.slice(colon + 1);
      continue;
    }

    if (eq > 0) {
      const key = item.slice(0, eq);
      let value = item.slice(eq + 1);
      if (value.startsWith("@")) {
        const file = value.slice(1);
        if (!fs.existsSync(file)) {
          throw new Error(`file not found: ${file}`);
        }
        value = fs.readFileSync(file, "utf8");
      }
      fields[key] = value;
      continue;
    }

    throw new Error(`don't know what to do with "${item}", expected key=value, key:=json, Header:value or key==query`);
  }

  return { headers, query, fields: { ...fields, ...rawFields } };
}

export function normalizeUrl(input) {
  let url = String(input || "").trim();
  if (!url) {
    throw new Error("no URL given");
  }
  if (url.startsWith(":")) {
    const rest = url.slice(1);
    if (/^\d/.test(rest)) {
      url = `http://localhost:${rest}`;
    } else {
      url = `http://localhost${rest.startsWith("/") ? "" : "/"}${rest}`;
    }
  } else if (!/^https?:\/\//i.test(url)) {
    const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url);
    url = `${isLocal ? "http" : "https"}://${url}`;
  }
  try {
    new URL(url);
  } catch {
    throw new Error(`invalid URL: ${input}`);
  }
  return url;
}

export function substitute(text, vars, missing) {
  return String(text).replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, name) => {
    if (name in vars) {
      return vars[name];
    }
    missing?.add(name);
    return match;
  });
}

export function applyVars(request, vars) {
  const missing = new Set();
  const url = substitute(request.url, vars, missing);
  const headers = {};
  for (const [key, value] of Object.entries(request.headers)) {
    headers[key] = substitute(value, vars, missing);
  }
  const query = request.query.map(([key, value]) => [key, substitute(value, vars, missing)]);
  const fields = {};
  for (const [key, value] of Object.entries(request.fields)) {
    fields[key] = typeof value === "string" ? substitute(value, vars, missing) : value;
  }
  return { url, headers, query, fields, missing: [...missing] };
}
