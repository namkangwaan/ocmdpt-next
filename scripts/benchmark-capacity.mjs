#!/usr/bin/env node
/**
 * oCMD Platform — Server Capacity & Concurrency Benchmark Script
 *
 * Benchmarks the Go API (/health and /api/public/scorecard) at increasing concurrency
 * levels to help size PostgreSQL connection pool (DB_MAX_OPEN_CONNS / DB_MAX_IDLE_CONNS),
 * Go API rate limits (RATE_LIMIT_RPS / RATE_LIMIT_BURST), and Nginx reverse-proxy limits
 * on the target production server.
 *
 * Usage:
 *   node scripts/benchmark-capacity.mjs
 *   node scripts/benchmark-capacity.mjs --base-url=http://127.0.0.1:8090 --duration=5 --pg-max-conns=100
 */

import os from "node:os";
import { performance } from "node:perf_hooks";

function parseArgs(argv) {
  const opts = {
    baseUrl: "http://127.0.0.1:8090",
    durationSec: 4,
    pgMaxConns: 100,
    replicas: 1,
    concurrencies: [10, 25, 50, 100],
  };
  for (const arg of argv.slice(2)) {
    if (arg.startsWith("--base-url=")) opts.baseUrl = arg.slice("--base-url=".length).replace(/\/+$/, "");
    else if (arg.startsWith("--duration=")) opts.durationSec = Math.max(1, Number(arg.slice("--duration=".length)) || 4);
    else if (arg.startsWith("--pg-max-conns=")) opts.pgMaxConns = Math.max(20, Number(arg.slice("--pg-max-conns=".length)) || 100);
    else if (arg.startsWith("--replicas=")) opts.replicas = Math.max(1, Number(arg.slice("--replicas=".length)) || 1);
  }
  return opts;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runStage(url, concurrency, durationSec) {
  const latencies = [];
  let okCount = 0;
  let rateLimitedCount = 0;
  let errorCount = 0;
  const deadline = performance.now() + durationSec * 1000;

  async function worker() {
    while (performance.now() < deadline) {
      const start = performance.now();
      try {
        const res = await fetch(url);
        await res.arrayBuffer();
        const elapsed = performance.now() - start;
        latencies.push(elapsed);
        if (res.status === 429) rateLimitedCount++;
        else if (res.ok) okCount++;
        else errorCount++;
      } catch {
        latencies.push(performance.now() - start);
        errorCount++;
      }
    }
  }

  const wallStart = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const wallSec = Math.max(0.001, (performance.now() - wallStart) / 1000);

  latencies.sort((a, b) => a - b);
  const total = okCount + rateLimitedCount + errorCount;
  return {
    concurrency,
    total,
    okCount,
    rateLimitedCount,
    errorCount,
    rps: total / wallSec,
    okRps: okCount / wallSec,
    p50: percentile(latencies, 50),
    p95: percentile(latencies, 95),
    p99: percentile(latencies, 99),
  };
}

async function main() {
  const opts = parseArgs(process.argv);
  const cpus = os.cpus();
  const totalMemGB = (os.totalmem() / 1024 ** 3).toFixed(2);

  console.log("=== oCMD Platform — Server Capacity Benchmark ===");
  console.log(`Host CPU Cores : ${cpus.length} (${cpus[0]?.model ?? "unknown"})`);
  console.log(`Host RAM       : ${totalMemGB} GB`);
  console.log(`Target API     : ${opts.baseUrl}`);
  console.log(`PG max_conns   : ${opts.pgMaxConns} (API replicas: ${opts.replicas})`);
  console.log("");

  try {
    const health = await fetch(`${opts.baseUrl}/health`);
    if (!health.ok) throw new Error(`HTTP ${health.status}`);
  } catch (err) {
    console.error(`ERROR: Cannot reach ${opts.baseUrl}/health (${err.message})`);
    process.exit(1);
  }

  const targets = [
    { name: "Health (/health - CPU/Go baseline)", url: `${opts.baseUrl}/health` },
    { name: "Public Scorecard (/api/public/scorecard - DB + Pool)", url: `${opts.baseUrl}/api/public/scorecard` },
  ];

  const dbResults = [];
  for (const target of targets) {
    console.log(`--- ${target.name} (${opts.durationSec}s per level) ---`);
    console.log("Conc |   Total |    OK |   429 |   Err |    RPS |  OK RPS |   p50 ms |   p95 ms |   p99 ms");
    for (const c of opts.concurrencies) {
      const r = await runStage(target.url, c, opts.durationSec);
      if (target.url.includes("/api/public/scorecard")) dbResults.push(r);
      console.log(
        `${String(r.concurrency).padStart(4)} | ${String(r.total).padStart(7)} | ${String(r.okCount).padStart(5)} | ${String(r.rateLimitedCount).padStart(5)} | ${String(r.errorCount).padStart(5)} | ${r.rps.toFixed(1).padStart(6)} | ${r.okRps.toFixed(1).padStart(7)} | ${r.p50.toFixed(1).padStart(8)} | ${r.p95.toFixed(1).padStart(8)} | ${r.p99.toFixed(1).padStart(8)}`,
      );
    }
    console.log("");
  }

  // Sizing recommendations
  const reservedPgConns = Math.max(10, Math.floor(opts.pgMaxConns * 0.15));
  const perReplicaMaxOpen = Math.max(10, Math.floor((opts.pgMaxConns - reservedPgConns) / opts.replicas));
  const perReplicaMaxIdle = Math.max(5, Math.floor(perReplicaMaxOpen * 0.5));

  const healthyDbStages = dbResults.filter((r) => r.errorCount === 0 && r.okCount > 0);
  const peakHealthyRps = healthyDbStages.reduce((m, r) => Math.max(m, r.okRps), 20);
  const safeSustainedRps = Math.max(10, Math.floor((peakHealthyRps * 0.7) / opts.replicas));
  const nginxPerIpRate = Math.max(10, Math.min(30, Math.floor(safeSustainedRps * 0.25)));

  console.log("=== Recommended Production Tuning ===");
  console.log(`1. Go DB Pool (.env for ${opts.replicas} API replica(s), keeping ${reservedPgConns} PG conns free for admin/migrations):`);
  console.log(`   DB_MAX_OPEN_CONNS=${perReplicaMaxOpen}`);
  console.log(`   DB_MAX_IDLE_CONNS=${perReplicaMaxIdle}`);
  console.log(`   DB_CONN_MAX_LIFETIME_MIN=60`);
  console.log(`   DB_CONN_MAX_IDLE_TIME_MIN=15`);
  console.log("");
  console.log(`2. Go API Rate Limit (.env):`);
  console.log(`   RATE_LIMIT_RPS=${Math.max(10, nginxPerIpRate)}     # per-IP behind trusted proxy`);
  console.log(`   RATE_LIMIT_BURST=${Math.max(20, nginxPerIpRate * 2)}`);
  console.log("");
  console.log(`3. Nginx Reverse Proxy (nginx.conf):`);
  console.log(`   worker_processes auto; # ${cpus.length} cores detected`);
  console.log(`   limit_req_zone $binary_remote_addr zone=api_limit:10m rate=${nginxPerIpRate}r/s;`);
  console.log(`   limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=10r/m;`);
  console.log(`   # On /api/ location: limit_req zone=api_limit burst=${nginxPerIpRate * 2} nodelay;`);
}

main();
