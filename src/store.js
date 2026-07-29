import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = path.join(os.homedir(), ".zreq");
const envsFile = path.join(dir, "envs.json");
const savedFile = path.join(dir, "saved.json");
const historyFile = path.join(dir, "history.jsonl");
const HISTORY_LIMIT = 200;

function ensureDir() {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  ensureDir();
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

export function loadEnvs() {
  const data = readJson(envsFile, null);
  if (!data || typeof data !== "object" || !data.envs) {
    return { active: "default", envs: { default: {} } };
  }
  if (!data.envs[data.active]) {
    data.active = Object.keys(data.envs)[0] || "default";
    data.envs[data.active] ||= {};
  }
  return data;
}

export function saveEnvs(data) {
  writeJson(envsFile, data);
}

export function activeVars() {
  const data = loadEnvs();
  return data.envs[data.active] || {};
}

export function loadSaved() {
  const data = readJson(savedFile, {});
  return data && typeof data === "object" ? data : {};
}

export function saveSaved(data) {
  writeJson(savedFile, data);
}

export function appendHistory(entry) {
  try {
    ensureDir();
    let lines = [];
    try {
      lines = fs.readFileSync(historyFile, "utf8").split("\n").filter(Boolean);
    } catch {}
    lines.push(JSON.stringify(entry));
    if (lines.length > HISTORY_LIMIT) {
      lines = lines.slice(lines.length - HISTORY_LIMIT);
    }
    fs.writeFileSync(historyFile, `${lines.join("\n")}\n`);
  } catch {}
}

export function readHistory(limit = 20) {
  try {
    const lines = fs.readFileSync(historyFile, "utf8").split("\n").filter(Boolean);
    return lines
      .slice(-limit)
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}
