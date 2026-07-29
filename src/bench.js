import { send } from "./http.js";
import { c, humanMs } from "./ui.js";

export function percentile(sorted, p) {
  if (sorted.length === 0) {
    return 0;
  }
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

async function runPool(total, concurrency, task) {
  const results = new Array(total);
  let next = 0;
  async function worker() {
    while (next < total) {
      const index = next;
      next += 1;
      results[index] = await task(index);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, total) }, worker);
  await Promise.all(workers);
  return results;
}

export async function benchmark(request, options, count, concurrency) {
  const results = await runPool(count, concurrency, async () => {
    try {
      const response = await send(request, options);
      return { ok: true, status: response.status, ms: response.elapsedMs };
    } catch (error) {
      return { ok: false, error: error.message, ms: null };
    }
  });

  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const times = succeeded.map((r) => r.ms).sort((a, b) => a - b);
  const totalTime = times.reduce((sum, t) => sum + t, 0);
  const mean = times.length ? totalTime / times.length : 0;

  const statuses = {};
  for (const r of succeeded) {
    statuses[r.status] = (statuses[r.status] || 0) + 1;
  }

  const lines = [];
  lines.push(`${c.bold(request.method)} ${request.url}`);
  lines.push(`  requests: ${count}   concurrency: ${concurrency}`);
  const statusSummary = Object.entries(statuses)
    .map(([status, n]) => `${status} x${n}`)
    .join("  ");
  lines.push(`  responses: ${statusSummary || "none"}${failed.length ? c.red(`   failed: ${failed.length}`) : ""}`);
  if (times.length > 0) {
    lines.push(
      `  min ${humanMs(times[0])}   mean ${humanMs(mean)}   p50 ${humanMs(percentile(times, 50))}   p95 ${humanMs(percentile(times, 95))}   p99 ${humanMs(percentile(times, 99))}   max ${humanMs(times[times.length - 1])}`,
    );
    const wallSeconds = Math.max(mean / 1000, totalTime / 1000 / Math.max(1, concurrency));
    const rps = times.length / Math.max(wallSeconds, 0.001);
    lines.push(`  throughput: ~${Math.round(rps)} req/s`);
  }
  if (failed.length > 0) {
    const firstError = failed[0].error;
    lines.push(c.red(`  first error: ${firstError}`));
  }
  return lines.join("\n");
}
