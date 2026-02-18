import type { APIRequestContext } from "@playwright/test";
import type { BonusRow, ApplyResult } from "./types.js";

export async function applyBonus(
  request: APIRequestContext,
  baseUrl: string,
  row: BonusRow
): Promise<ApplyResult> {
  const url = `${baseUrl}/api/Subscription/${row.hash}/bonus-options/${row.identifier}`;

  try {
    const resp = await request.post(url, { data: "" });
    const status = resp.status();

    let msg = "";
    try {
      const ct = resp.headers()["content-type"] ?? "";
      if (ct.includes("application/json")) msg = JSON.stringify(await resp.json());
      else msg = await resp.text();
    } catch {
      msg = "";
    }

    const ok = status === 200;

    const defaultMsg =
      status === 200 ? "OK" :
      status === 403 ? "Não elegível (403)" :
      `Falha HTTP ${status}`;

    return {
      ...row,
      ok,
      status,
      message: msg || defaultMsg
    };
  } catch (err: any) {
    return {
      ...row,
      ok: false,
      status: 0,
      message: err?.message ?? "Erro desconhecido"
    };
  }
}
