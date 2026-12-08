import test from "node:test";
import assert from "node:assert/strict";
import { buildOnchainCrossCheck, fetchSolanaMint } from "../src/solana.mjs";
import { buildReport } from "../src/report.mjs";
import { buildComparison, comparisonToCsv, reportToMarkdown } from "../src/insights.mjs";

const MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const rpcResponse = (result) => ({
  ok: true,
  status: 200,
  text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result }),
});

function mockFetch({ supply, info, fail } = {}) {
  return async (url, options) => {
    assert.equal(url, "https://api.mainnet-beta.solana.com");
    const body = JSON.parse(options.body);
    // Read-only guarantee: only these two methods may ever be sent.
    assert.ok(["getTokenSupply", "getAccountInfo"].includes(body.method), body.method);
    if (fail) throw new Error(fail);
    if (body.method === "getTokenSupply") {
      return rpcResponse({ context: { slot: 123 }, value: supply ?? { amount: "1000000000", decimals: 6, uiAmount: 1000, uiAmountString: "1000" } });
    }
    return rpcResponse({
      context: { slot: 124 },
      value: info === null ? null : {
        owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        data: { program: "spl-token", parsed: { type: "mint", info: info ?? { decimals: 6, supply: "1000000000", mintAuthority: null, freezeAuthority: null, isInitialized: true } } },
      },
    });
  };
}

const baseReportInput = (extra = {}) => ({
  address: MINT,
  retrievedAt: "2026-12-09T00:00:00Z",
  sources: [
    { name: "token", endpoint: "GET token", status: "ok" },
    { name: "info", endpoint: "GET info", status: "ok" },
  ],
  token: {
    data: { attributes: { name: "Example", symbol: "EX", decimals: 6, price_usd: "2", fdv_usd: "2000", normalized_total_supply: "1000", total_reserve_in_usd: "500000", volume_usd: { h24: "10000" } } },
    included: [{ id: "solana_pool", type: "pool", attributes: { name: "EX / SOL", reserve_in_usd: "400000", locked_liquidity_percentage: "80", pool_created_at: "2026-01-01T00:00:00Z" }, relationships: { dex: { data: { id: "raydium" } } } }],
  },
  info: { data: { attributes: { gt_score: 88, mint_authority: "no", freeze_authority: "no", is_honeypot: "no", holders: { count: 5000, distribution_percentage: { top_10: "20" } } } } },
  holders: { data: { attributes: { holders: [{ rank: 1, address: "wallet", percentage: "20", value: "1" }] } } },
  ohlcv: { data: { attributes: { ohlcv_list: Array.from({ length: 10 }, (_, d) => [1764979200 + d * 86400, 2, 2, 2, 2, 100]) } } },
  ...extra,
});

test("fetchSolanaMint parses supply, decimals and disabled authorities", async () => {
  const onchain = await fetchSolanaMint(MINT, { fetchImpl: mockFetch() });
  assert.equal(onchain.status, "ok");
  assert.equal(onchain.supplyUiAmount, 1000);
  assert.equal(onchain.supplyRaw, "1000000000");
  assert.equal(onchain.decimals, 6);
  assert.equal(onchain.mintAuthority, null);
  assert.equal(onchain.freezeAuthority, null);
  assert.equal(onchain.slot, 124);
});

test("fetchSolanaMint degrades to status=error instead of throwing", async () => {
  const network = await fetchSolanaMint(MINT, { fetchImpl: mockFetch({ fail: "socket hang up" }) });
  assert.equal(network.status, "error");
  assert.match(network.error, /socket hang up/);

  const missing = await fetchSolanaMint(MINT, { fetchImpl: mockFetch({ info: null }) });
  assert.equal(missing.status, "error");
  assert.match(missing.error, /not found/);

  const rateLimited = await fetchSolanaMint(MINT, {
    fetchImpl: async () => ({ ok: false, status: 429, text: async () => JSON.stringify({ error: { message: "Too many requests" } }) }),
  });
  assert.equal(rateLimited.status, "error");
  assert.match(rateLimited.error, /Too many requests/);
});

test("cross-check computes implied FDV and supply/decimals/authority agreement", () => {
  const cc = buildOnchainCrossCheck(
    { status: "ok", supplyUiAmount: 1100, decimals: 6, mintAuthority: "Auth111111111111111111111111111111111111111", freezeAuthority: null },
    { priceUsd: 2, fdvUsd: 2000, normalizedTotalSupply: 1000, decimals: 6, mintAuthority: "yes", freezeAuthority: "no" },
  );
  assert.equal(cc.impliedFdvUsd, 2200);
  assert.equal(cc.impliedFdvVsCoingeckoFdvPercentage, 10);
  assert.equal(cc.supplyVsCoingeckoPercentage, 10);
  assert.equal(cc.decimalsMatch, true);
  assert.equal(cc.mintAuthorityMatch, true);
  assert.equal(cc.freezeAuthorityMatch, true);
  assert.equal(buildOnchainCrossCheck({ status: "error" }, {}), null);
});

test("zero on-chain supply (wrapped SOL) makes implied FDV not applicable", () => {
  const cc = buildOnchainCrossCheck(
    { status: "ok", supplyUiAmount: 0, decimals: 9, mintAuthority: null, freezeAuthority: null },
    { priceUsd: 100, fdvUsd: 1000000, normalizedTotalSupply: 500000, decimals: 9, mintAuthority: "no", freezeAuthority: "no" },
  );
  assert.equal(cc.impliedFdvUsd, null);
  assert.equal(cc.supplyVsCoingeckoPercentage, null);
  assert.equal(cc.zeroSupply, true);
});

test("report includes on-chain check and positive authority confirmation", async () => {
  const onchain = await fetchSolanaMint(MINT, { fetchImpl: mockFetch() });
  const report = buildReport(baseReportInput({
    onchain,
    sources: [...baseReportInput().sources, { name: "solana-rpc", endpoint: "Solana JSON-RPC", status: "ok" }],
  }));
  assert.equal(report.onchain.status, "ok");
  assert.equal(report.onchain.crossCheck.impliedFdvUsd, 2000);
  assert.ok(report.positiveChecks.some((c) => c.title.includes("disabled on-chain")));
  assert.equal(report.dataCompleteness.endpointsTotal, 2); // RPC not counted as a CoinGecko endpoint
  assert.match(reportToMarkdown(report), /On-chain check \(Solana RPC, read-only\)/);
  assert.match(reportToMarkdown(report), /Implied FDV/);
});

test("RPC failure does not change score or CoinGecko completeness", () => {
  const without = buildReport(baseReportInput());
  const degraded = buildReport(baseReportInput({
    onchain: { status: "error", error: "Solana RPC HTTP 429", source: "Solana JSON-RPC" },
    sources: [...baseReportInput().sources, { name: "solana-rpc", endpoint: "Solana JSON-RPC", status: "error", error: "Solana RPC HTTP 429" }],
  }));
  assert.equal(degraded.reviewScore, without.reviewScore);
  assert.equal(degraded.risks.length, without.risks.length);
  assert.equal(degraded.dataCompleteness.label, without.dataCompleteness.label);
  assert.equal(degraded.onchain.status, "error");
  assert.match(reportToMarkdown(degraded), /CoinGecko report unaffected/);
});

test("on-chain enabled authority is flagged even when CoinGecko says no", async () => {
  const onchain = await fetchSolanaMint(MINT, {
    fetchImpl: mockFetch({ info: { decimals: 6, supply: "1000000000", mintAuthority: "Auth111111111111111111111111111111111111111", freezeAuthority: "Freeze1111111111111111111111111111111111111", isInitialized: true } }),
  });
  const report = buildReport(baseReportInput({ onchain }));
  assert.ok(report.risks.some((r) => r.level === "high" && r.title.includes("Mint authority enabled on-chain")));
  assert.ok(report.risks.some((r) => r.level === "high" && r.title.includes("Freeze authority enabled on-chain")));
  assert.equal(report.onchain.crossCheck.mintAuthorityMatch, false);
});

test("decimals mismatch and supply divergence are flagged without double-counting authority", () => {
  const report = buildReport(baseReportInput({
    onchain: { status: "ok", supplyUiAmount: 2000, supplyUiAmountString: "2000", supplyRaw: "2000000000", decimals: 9, mintAuthority: null, freezeAuthority: null, slot: 1, source: "Solana JSON-RPC" },
  }));
  assert.ok(report.risks.some((r) => r.title.includes("Decimals disagree")));
  assert.ok(report.risks.some((r) => r.title.includes("On-chain supply differs")));
  assert.equal(report.onchain.crossCheck.impliedFdvUsd, 4000);
});

test("comparison rows and CSV carry on-chain fields", async () => {
  const onchain = await fetchSolanaMint(MINT, { fetchImpl: mockFetch() });
  const a = buildReport(baseReportInput({ onchain }));
  const b = buildReport(baseReportInput({ onchain: { status: "error", error: "down" } }));
  const comparison = buildComparison([a, b]);
  assert.equal(comparison.rows[0].onchainStatus, "ok");
  assert.equal(comparison.rows[0].impliedFdvUsd, 2000);
  assert.equal(comparison.rows[0].mintAuthorityOnchain, "disabled");
  assert.equal(comparison.rows[1].onchainStatus, "error");
  assert.equal(comparison.rows[1].impliedFdvUsd, null);
  assert.match(comparisonToCsv(comparison), /impliedFdvUsd/);
});
