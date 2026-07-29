let colorEnabled =
  process.stdout.isTTY === true &&
  !("NO_COLOR" in process.env) &&
  process.env.TERM !== "dumb";

export function setColor(enabled) {
  colorEnabled = enabled;
}

export function colorsOn() {
  return colorEnabled;
}

function wrap(code, text) {
  if (!colorEnabled) {
    return String(text);
  }
  return `[${code}m${text}[0m`;
}

export const c = {
  bold: (s) => wrap(1, s),
  dim: (s) => wrap(2, s),
  red: (s) => wrap(31, s),
  green: (s) => wrap(32, s),
  yellow: (s) => wrap(33, s),
  blue: (s) => wrap(34, s),
  magenta: (s) => wrap(35, s),
  cyan: (s) => wrap(36, s),
  gray: (s) => wrap(90, s),
};

export function statusColor(status) {
  if (status >= 500) return c.red;
  if (status >= 400) return c.yellow;
  if (status >= 300) return c.cyan;
  return c.green;
}

export function humanBytes(n) {
  if (!Number.isFinite(n) || n < 0) {
    return "0 B";
  }
  if (n < 1024) {
    return `${n} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let value = n;
  let unit = "B";
  for (const next of units) {
    if (value < 1024) {
      break;
    }
    value /= 1024;
    unit = next;
  }
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${unit}`;
}

export function humanMs(ms) {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`;
  }
  return `${Math.round(ms)}ms`;
}

export function prettyJson(value, indent = 0) {
  const pad = "  ".repeat(indent);
  const padIn = "  ".repeat(indent + 1);
  if (value === null) {
    return c.magenta("null");
  }
  if (typeof value === "boolean") {
    return c.magenta(String(value));
  }
  if (typeof value === "number") {
    return c.yellow(String(value));
  }
  if (typeof value === "string") {
    return c.green(JSON.stringify(value));
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "[]";
    }
    const rows = value.map((item) => padIn + prettyJson(item, indent + 1));
    return `[\n${rows.join(",\n")}\n${pad}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      return "{}";
    }
    const rows = keys.map(
      (key) => `${padIn}${c.cyan(JSON.stringify(key))}: ${prettyJson(value[key], indent + 1)}`,
    );
    return `{\n${rows.join(",\n")}\n${pad}}`;
  }
  return JSON.stringify(value);
}
