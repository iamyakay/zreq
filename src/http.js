export async function send(request, options) {
  const url = new URL(request.url);
  for (const [key, value] of request.query) {
    url.searchParams.append(key, value);
  }

  const headers = { ...request.headers };
  const headerNames = new Set(Object.keys(headers).map((h) => h.toLowerCase()));

  if (!headerNames.has("accept")) {
    headers.Accept = "application/json, */*;q=0.5";
  }
  if (!headerNames.has("user-agent")) {
    headers["User-Agent"] = `zreq/${options.version}`;
  }
  if (options.auth) {
    headers.Authorization = `Basic ${Buffer.from(options.auth).toString("base64")}`;
  }
  if (options.bearer) {
    headers.Authorization = `Bearer ${options.bearer}`;
  }

  let body = null;
  if (request.body != null) {
    body = request.body;
    if (!headerNames.has("content-type")) {
      headers["Content-Type"] = request.bodyType || "application/json";
    }
  }

  if (options.insecure) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  }

  const timeoutMs = Math.max(1, Math.round((options.timeout ?? 30) * 1000));
  const started = performance.now();

  let response;
  try {
    response = await fetch(url, {
      method: request.method,
      headers,
      body,
      redirect: options.noFollow ? "manual" : "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw friendlyNetworkError(error, url, timeoutMs);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const elapsedMs = performance.now() - started;

  return {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    headers: [...response.headers.entries()],
    buffer,
    elapsedMs,
    finalUrl: response.url || url.toString(),
    sentHeaders: headers,
    sentBody: body,
    method: request.method,
  };
}

function friendlyNetworkError(error, url, timeoutMs) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return new Error(`request timed out after ${timeoutMs / 1000}s (${url.host}), try a bigger -t`);
  }
  const code = error?.cause?.code || error?.code;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return new Error(`could not resolve host ${url.hostname}`);
  }
  if (code === "ECONNREFUSED") {
    return new Error(`connection refused by ${url.host}, is the server running?`);
  }
  if (code === "ECONNRESET") {
    return new Error(`connection reset by ${url.host}`);
  }
  if (code === "CERT_HAS_EXPIRED" || String(error?.cause?.message || "").includes("certificate")) {
    return new Error(`TLS certificate problem for ${url.host}, use --insecure to skip verification`);
  }
  return new Error(`request to ${url.host} failed: ${error?.cause?.message || error?.message || error}`);
}

export function buildBody(flags, fields, stdinBody) {
  if (flags.raw != null) {
    return { body: flags.raw, bodyType: flags.type || "text/plain" };
  }
  if (stdinBody != null) {
    return { body: stdinBody, bodyType: flags.type || "application/json" };
  }
  const keys = Object.keys(fields);
  if (keys.length === 0) {
    return { body: null, bodyType: null };
  }
  if (flags.form) {
    const params = new URLSearchParams();
    for (const key of keys) {
      params.append(key, String(fields[key]));
    }
    return { body: params.toString(), bodyType: "application/x-www-form-urlencoded" };
  }
  return { body: JSON.stringify(fields), bodyType: flags.type || "application/json" };
}
