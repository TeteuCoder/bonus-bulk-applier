import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";
import type { BonusRow, ApplyResult } from "./types.js";

export function readBonusCsv(csvPath: string): BonusRow[] {
  const abs = path.resolve(csvPath);
  if (!fs.existsSync(abs)) throw new Error(`CSV não encontrado: ${abs}`);

  const content = fs.readFileSync(abs, "utf8");
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  }) as Record<string, string>[];

  const rows = records.map((r, idx) => {
    const hash = (r.hash ?? "").trim();
    const identifier = (r.identifier ?? "").trim();
    if (!hash || !identifier) {
      throw new Error(`Linha ${idx + 2} inválida. Esperado: hash,identifier`);
    }
    return { hash, identifier };
  });

  // dedupe: hash|identifier
  const seen = new Set<string>();
  const deduped: BonusRow[] = [];
  for (const row of rows) {
    const key = `${row.hash}|${row.identifier}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(row);
    }
  }

  return deduped;
}

export function writeResultsCsv(resultsPath: string, results: ApplyResult[]) {
  const header = "hash,identifier,ok,status,message\n";
  const lines = results.map(r => {
    const safeMsg = (r.message ?? "").replaceAll('"', '""');
    return `${r.hash},${r.identifier},${r.ok},${r.status},"${safeMsg}"`;
  });

  fs.mkdirSync(path.dirname(path.resolve(resultsPath)), { recursive: true });
  fs.writeFileSync(path.resolve(resultsPath), header + lines.join("\n"), "utf8");
}
