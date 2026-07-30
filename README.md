# zreq

A tiny HTTP client for your terminal. Zero dependencies, instant startup, and the stuff you actually want built in: saved requests, environments with variables, and a benchmark mode.

Think of it as curl with good defaults, or httpie without the Python install.

[![CI](https://github.com/iamyakay/zreq/actions/workflows/ci.yml/badge.svg)](https://github.com/iamyakay/zreq/actions)
[![npm](https://img.shields.io/npm/v/zreq)](https://www.npmjs.com/package/zreq)
[![node](https://img.shields.io/node/v/zreq)](https://nodejs.org)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![zreq demo](assets/demo.svg)

## Why

- **Zero dependencies.** One package, nothing else in your node_modules.
- **JSON first.** Responses are pretty printed and colored. Request bodies are built from simple `key=value` pairs.
- **Saved requests.** Stop reaching for your shell history to find that one curl command.
- **Environments.** Point the same request at dev, staging or prod with `{{variables}}`.
- **Benchmarking.** `-b 100 -c 10` gives you p50/p95/p99 latency without installing another tool.
- **Friendly URLs.** `zreq :3000/users` hits localhost. `zreq api.example.com` assumes https.

## Install

```bash
npm install -g zreq
```

Or straight from GitHub:

```bash
npm install -g github:iamyakay/zreq
```

Needs Node 18.17 or newer. That's it.

## Usage

```bash
zreq [method] <url> [items...] [flags]
```

Method defaults to GET, or POST when you send data.

### Request items

| Syntax | Meaning | Example |
|---|---|---|
| `key=value` | JSON body field | `name=Zap` sends `{"name":"Zap"}` |
| `key:=json` | raw JSON field | `age:=25`, `tags:=[1,2]`, `ok:=true` |
| `Header:value` | request header | `Authorization:token abc` |
| `key==value` | query parameter | `page==2` |
| `key=@file` | field from file | `body=@notes.txt` |

### Examples

```bash
# GET with query params
zreq get api.example.com/search q==terminal page==2

# POST JSON without writing JSON
zreq post api.example.com/users name=Zap age:=19 admin:=false

# headers and auth
zreq get api.example.com/me Authorization:"Bearer abc123"
zreq get api.example.com/me --bearer abc123
zreq get api.example.com/me -a user:pass

# hit your local dev server
zreq :3000/api/health

# pipe a body in
cat payload.json | zreq post api.example.com/import

# form encoded instead of JSON
zreq post example.com/login -f user=zap pass=hunter2

# download a file
zreq get example.com/logo.png -o logo.png

# see everything that was sent and received
zreq get api.example.com/debug -v
```

### Saved requests

Save any request under a name and replay it later. Extra items and flags merge on top when you run it.

```bash
zreq save gh-me get api.github.com/user Authorization:"token {{gh_token}}"
zreq run gh-me
zreq run gh-me -v
zreq ls
zreq rm gh-me
```

### Environments

Use `{{name}}` anywhere in a URL, header or field. Variables live in named environments, and you can switch between them.

```bash
zreq env set base https://api.staging.example.com
zreq get {{base}}/users

zreq env use prod
zreq env set base https://api.example.com
zreq get {{base}}/users

zreq env          # show active environment
zreq env list     # list all environments
```

Everything is stored in `~/.zreq/` as plain JSON you can edit by hand.

### Benchmarking

```bash
zreq get api.example.com/health -b 100 -c 10
```

```
GET https://api.example.com/health
  requests: 100   concurrency: 10
  responses: 200 x100
  min 12ms   mean 24ms   p50 22ms   p95 41ms   p99 55ms   max 61ms
  throughput: ~410 req/s
```

### Scripting

`--json` prints a single machine readable object with status, timing, headers and parsed body. Perfect for piping into `jq`.

```bash
zreq get api.example.com/users --json | jq '.body[0].name'
zreq get api.example.com/health --json | jq '.timeMs'
```

There's also `zreq history` for your last 20 requests.

## All flags

```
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
-b, --bench N        benchmark: send N requests, print latency stats
-c, --concurrency N  parallel requests during benchmark (default 1)
    --json           machine readable output
    --no-follow      don't follow redirects
    --no-color       disable colors (NO_COLOR is also respected)
    --insecure       skip TLS certificate verification
```

## Comparison

| | curl | httpie | zreq |
|---|---|---|---|
| JSON body from key=value | no | yes | yes |
| Pretty JSON output | no | yes | yes |
| Saved requests | no | no | yes |
| Environments / variables | no | no | yes |
| Built in benchmarking | no | no | yes |
| Install size | system | ~50 MB Python | tiny, zero deps |

curl is still the right tool for weird edge cases and every protocol under the sun. zreq covers the 95% of requests you make every day while building an API.

## Contributing

Bug reports and PRs welcome. Run the tests with:

```bash
npm test
```

## License

MIT
