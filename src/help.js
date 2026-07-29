import { c } from "./ui.js";

export function helpText() {
  const b = c.bold;
  const d = c.dim;
  const y = c.cyan;
  return `${b("zreq")} ${d("- a tiny HTTP client for your terminal")}

${b("USAGE")}
  zreq [method] <url> [items...] [flags]

  method defaults to GET, or POST when you send data.
  URLs are friendly: ${y("zreq :3000/users")} means http://localhost:3000/users
  and ${y("zreq api.example.com")} means https://api.example.com

${b("REQUEST ITEMS")}
  ${y("name=Zap")}            JSON body field        {"name": "Zap"}
  ${y("age:=25")}             raw JSON field         {"age": 25} (numbers, bools, arrays)
  ${y("X-Token:abc")}         request header
  ${y("page==2")}             query parameter        ?page=2
  ${y("body=@file.txt")}      field value read from a file

${b("FLAGS")}
  -v, --verbose        show request and response headers
  -i, --include        show response headers
  -q, --quiet          body only, no status line
  -o, --output FILE    write response body to a file
  -t, --timeout SECS   request timeout (default 30)
  -a, --auth USER:PASS basic auth
      --bearer TOKEN   bearer token auth
  -f, --form           send body as form-urlencoded instead of JSON
      --raw TEXT       send TEXT as the raw request body
      --type TYPE      override the content type
  -b, --bench N        benchmark: send N requests and print latency stats
  -c, --concurrency N  parallel requests during benchmark (default 1)
      --json           machine-readable output for piping and scripts
      --no-follow      don't follow redirects
      --no-color       disable colors
      --insecure       skip TLS certificate verification
  -h, --help           this help
  -V, --version        print version

${b("SAVED REQUESTS")}
  zreq save me get api.github.com/user Authorization:"token {{gh}}"
  zreq run me                 replay it
  zreq ls                     list saved requests
  zreq rm me                  delete one

${b("ENVIRONMENTS")}
  Use ${y("{{name}}")} anywhere in URLs, headers or fields.
  zreq env set base https://api.example.com
  zreq get {{base}}/users
  zreq env use prod           switch environment
  zreq env                    show active vars

${b("MORE")}
  zreq history                last 20 requests
  cat data.json | zreq post api.example.com/upload
  zreq get api.example.com -b 100 -c 10

${d("docs: https://github.com/iamyakay/zreq")}
`;
}
