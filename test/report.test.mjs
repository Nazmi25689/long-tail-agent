import test from "node:test";
import assert from "node:assert/strict";
import { buildReport, isSolanaAddress } from "../src/report.mjs";

test("validates Solana base58 addresses", () => {
  assert.equal(isSolanaAddress("So11111111111111111111111111111111111111112"), true);
  assert.equal(isSolanaAddress("0OIl-not-base58"), false);
});

test("builds a sourced report and flags concentration", () => {
  const report = buildReport({
    address: "So11111111111111111111111111111111111111112",
    retrievedAt: "2026-12-06T00:00:00Z",
    sources: [{ name: "token", endpoint: "GET /onchain/networks/solana/tokens/{address}", status: "ok" }],
    token: {
      data: { attributes: { name: "Example", symbol: "EX", price_usd: "2", fdv_usd: "2000000", volume_usd: { h24: "5000" }, price_change_percentage: { h24: "3" } } },
      included: [{ id: "solana_pool", type: "pool", attributes: { address: "pool", name: "EX / SOL", reserve_in_usd: "5000", volume_usd: { h24: "5000" } }, relationships: { dex: { data: { id: "raydium" } } } }],
    },
    info: { data: { attributes: { gt_score: 55, mint_authority: "no", freeze_authority: "yes", is_honeypot: "unknown", holders: { count: 100, distribution_percentage: { top_10: "61.5", "11_20": "10", "21_40": "8", rest: "20.5" } } } } },
    holders: { data: { attributes: { holders: [{ rank: 1, address: "wallet", percentage: "40", value: "1000" }] } } },
    ohlcv: { data: { attributes: { ohlcv_list: [[1764979200, 1, 2, 0.5, 1.5, 100]] } } },
  });
  assert.equal(report.summary.top10Percentage, 61.5);
  assert.equal(report.pools[0].reserveUsd, 5000);
  assert.ok(report.risks.some((r) => r.title.includes("concentration")));
  assert.ok(report.risks.some((r) => r.title.includes("Freeze")));
  assert.equal(report.attribution, "Data by CoinGecko");
});

test("scores concentration on unlabeled share when LP labels explain raw top-10", () => {
  const report = buildReport({
    address: "So11111111111111111111111111111111111111112",
    retrievedAt: "2026-12-06T00:00:00Z",
    sources: [{ name: "token", endpoint: "GET token", status: "ok" }],
    token: { data: { attributes: { name: "Wrapped", symbol: "W", price_usd: "10", fdv_usd: "1000000", total_reserve_in_usd: "500000", volume_usd: { h24: "10000" } } },
      included: [{ id: "solana_pool", type: "pool", attributes: { name: "W / SOL", reserve_in_usd: "400000", locked_liquidity_percentage: "80", pool_created_at: "2026-01-01T00:00:00Z" }, relationships: { dex: { data: { id: "raydium" } } } }] },
    info: { data: { attributes: { gt_score: 88, gt_score_details: { pool: 90, holders: 85 }, mint_authority: "no", freeze_authority: "no", is_honeypot: "no", holders: { count: 5000, distribution_percentage: { top_10: "60" } } } } },
    holders: { data: { attributes: { holders: [
      { rank: 1, address: "lp", label: "LP", percentage: "45", value: "1" },
      { rank: 2, address: "wallet", percentage: "15", value: "1" },
    ] } } },
    ohlcv: { data: { attributes: { ohlcv_list: Array.from({ length: 10 }, (_, d) => [1764979200 + d * 86400, 10, 10, 10, 10, 100]) } } },
  });
  assert.equal(report.summary.top10Percentage, 60);
  assert.equal(report.summary.effectiveTop10Percentage, 15);
  assert.ok(!report.risks.some((r) => r.category === "concentration"));
  assert.ok(report.positiveChecks.some((c) => c.title.includes("Effective top-10")));
  assert.equal(report.scoreBreakdown.length, 5);
  assert.ok(report.verdict.label.length > 0);
});

test("missing fields and failed endpoints reduce data completeness openly", () => {
  const report = buildReport({
    address: "So11111111111111111111111111111111111111112",
    retrievedAt: "2026-12-06T00:00:00Z",
    sources: [
      { name: "token", endpoint: "GET token", status: "ok" },
      { name: "info", endpoint: "GET info", status: "error", error: "timeout" },
    ],
    token: { data: { attributes: { name: "Sparse", symbol: "SP" } }, included: [] },
  });
  assert.equal(report.dataCompleteness.endpointsOk, 1);
  assert.ok(report.dataCompleteness.missingFields.includes("price"));
  assert.ok(report.risks.some((r) => r.title.includes("endpoints failed")));
  assert.ok(report.risks.every((r) => r.why && r.nextCheck && typeof r.deduction === "number"));
});

test("null API fields stay not-returned instead of becoming zero", () => {
  const report = buildReport({
    address: "So11111111111111111111111111111111111111112",
    sources: [],
    token: { data: { attributes: { price_usd: null } }, included: [] },
    info: { data: { attributes: { developer_holding_percentage: null } } },
  });
  assert.equal(report.summary.priceUsd, null);
  assert.equal(report.summary.developerHoldingPercentage, null);
});
