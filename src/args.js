export const FLAG_SPEC = {
  "-v": { name: "verbose", value: false },
  "--verbose": { name: "verbose", value: false },
  "-i": { name: "include", value: false },
  "--include": { name: "include", value: false },
  "-q": { name: "quiet", value: false },
  "--quiet": { name: "quiet", value: false },
  "-o": { name: "output", value: true },
  "--output": { name: "output", value: true },
  "-t": { name: "timeout", value: true },
  "--timeout": { name: "timeout", value: true },
  "-a": { name: "auth", value: true },
  "--auth": { name: "auth", value: true },
  "--bearer": { name: "bearer", value: true },
  "-f": { name: "form", value: false },
  "--form": { name: "form", value: false },
  "--raw": { name: "raw", value: true },
  "--type": { name: "type", value: true },
  "-b": { name: "bench", value: true },
  "--bench": { name: "bench", value: true },
  "-c": { name: "concurrency", value: true },
  "--concurrency": { name: "concurrency", value: true },
  "--json": { name: "json", value: false },
  "--no-color": { name: "noColor", value: false },
  "--no-follow": { name: "noFollow", value: false },
  "--insecure": { name: "insecure", value: false },
  "-h": { name: "help", value: false },
  "--help": { name: "help", value: false },
  "-V": { name: "version", value: false },
  "--version": { name: "version", value: false },
};

export function parseArgs(tokens) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === "--") {
      positionals.push(...tokens.slice(i + 1));
      break;
    }
    if (token.startsWith("-") && token.length > 1 && !/^-\d/.test(token)) {
      let key = token;
      let inline = null;
      const eq = token.indexOf("=");
      if (token.startsWith("--") && eq > 0) {
        key = token.slice(0, eq);
        inline = token.slice(eq + 1);
      }
      const spec = FLAG_SPEC[key];
      if (!spec) {
        throw new Error(`unknown flag ${key}, run zreq --help`);
      }
      if (spec.value) {
        if (inline !== null) {
          flags[spec.name] = inline;
        } else {
          i += 1;
          if (i >= tokens.length) {
            throw new Error(`flag ${key} needs a value`);
          }
          flags[spec.name] = tokens[i];
        }
      } else {
        flags[spec.name] = true;
      }
      continue;
    }
    positionals.push(token);
  }

  return { flags, positionals };
}
