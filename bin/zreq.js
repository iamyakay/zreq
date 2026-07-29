#!/usr/bin/env node
import { main } from "../src/main.js";

main(process.argv.slice(2)).catch((error) => {
  process.stderr.write(`zreq: ${error?.message || error}\n`);
  process.exit(1);
});
