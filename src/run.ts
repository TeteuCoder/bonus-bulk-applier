import "dotenv/config";
import { request as pwRequest } from "@playwright/test";
import { readBonusCsv, writeResultsCsv } from "./csv.js";
import { applyBonus } from "./api.js";
import type { ApplyResult, BonusRow } from "./types.js";

function env(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Env faltando: ${name}`);
  return v;
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length) as any;
  let i = 0;

  async function next() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, next));
  return results;
}

(async () => {
  const baseUrl = env("API_BASE_URL");
  const token = process.env.API_TOKEN ?? "";
  const csvPath = process.env.CSV_PATH ?? "./input/bonuses.csv";
  const resultsPath = process.env.RESULTS_PATH ?? "./output/results.csv";
  const concurrency = Number(process.env.CONCURRENCY ?? "3");

  if (!token.trim()) {
    throw new Error("API_TOKEN não definido no .env (cole o bearer token).");
  }

  const rows: BonusRow[] = readBonusCsv(csvPath);

  console.log("=== Bonus Bulk Applier ===");
  console.log("Base URL:", baseUrl);
  console.log("CSV:", csvPath);
  console.log("Resultados:", resultsPath);
  console.log("Concorrência:", concurrency);
  console.log("Total de linhas (deduplicadas):", rows.length);
  console.log("==========================\n");

  const ctx = await pwRequest.newContext({
    baseURL: baseUrl,
    extraHTTPHeaders: {
      accept: "*/*",
      authorization: `bearer ${token}`,
      "x-requested-with": "XMLHttpRequest",
    },
  });

  const results: ApplyResult[] = await runWithConcurrency(rows, concurrency, async (row, idx) => {
    const r = await applyBonus(ctx, baseUrl, row);

    const tag = r.ok ? "✅" : (r.status === 403 ? "⛔" : "❌");
    console.log(`${tag} [${idx + 1}/${rows.length}] ${row.hash} -> ${row.identifier} | ${r.status}`);

    return r;
  });

  await ctx.dispose();

  writeResultsCsv(resultsPath, results);

  const byStatus = results.reduce<Record<string, number>>((acc, r) => {
    const k = String(r.status);
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

  const okCount = results.filter(r => r.ok).length;
  const failCount = results.length - okCount;

  console.log("\n=== Resumo ===");
  console.log(`Sucessos (200): ${okCount}`);
  console.log(`Falhas: ${failCount}`);
  console.log("Por status:", byStatus);
  console.log(`Arquivo de saída: ${resultsPath}`);
})();
