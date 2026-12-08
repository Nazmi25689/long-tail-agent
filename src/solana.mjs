// Read-only Solana mainnet-beta JSON-RPC checks.
// Only getTokenSupply and getAccountInfo are called: no wallet, no signing,
// no transactions. Every failure is returned as { status: "error" } so the
// CoinGecko report can render unchanged (graceful degradation).

export const DEFAULT_SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com";

const num = (v) => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const round = (v, d = 2) => (v == null ? null : Number(v.toFixed(d)));

async function rpcCall(fetchImpl, rpcUrl, method, params, timeoutMs) {
  const response = await fetchImpl(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let json;
  try { json = JSON.parse(text); } catch { throw new Error(`Solana RPC returned non-JSON (HTTP ${response.status})`); }
  if (!response.ok) throw new Error(json?.error?.message || `Solana RPC HTTP ${response.status}`);
  if (json?.error) throw new Error(json.error.message || `Solana RPC error ${json.error.code ?? ""}`.trim());
  if (!("result" in json)) throw new Error("Solana RPC response had no result");
  return json.result;
}

/**
 * Fetch mint supply / decimals / authorities for one mint address.
 * Never throws: resolves to { status: "ok", ... } or { status: "error", error }.
 */
export async function fetchSolanaMint(address, {
  fetchImpl = fetch,
  rpcUrl = process.env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC_URL,
  timeoutMs = 10000,
} = {}) {
  const endpoint = rpcUrl === DEFAULT_SOLANA_RPC_URL ? "Solana mainnet-beta public RPC" : "Solana RPC (SOLANA_RPC_URL)";
  try {
    const [supplyResult, accountResult] = await Promise.all([
      rpcCall(fetchImpl, rpcUrl, "getTokenSupply", [address], timeoutMs),
      rpcCall(fetchImpl, rpcUrl, "getAccountInfo", [address, { encoding: "jsonParsed" }], timeoutMs),
    ]);
    const account = accountResult?.value ?? null;
    if (!account) throw new Error("Mint account not found on Solana mainnet-beta");
    const parsed = account.data?.parsed ?? null;
    if (parsed?.type !== "mint" || !parsed.info) {
      throw new Error(`Account is not a parsed SPL mint (type: ${parsed?.type ?? "unparsed"})`);
    }
    const info = parsed.info;
    const supply = supplyResult?.value ?? {};
    return {
      status: "ok",
      network: "solana-mainnet-beta",
      endpoint,
      slot: num(accountResult?.context?.slot) ?? num(supplyResult?.context?.slot),
      program: account.data?.program ?? null,
      programId: account.owner ?? null,
      isInitialized: info.isInitialized ?? null,
      decimals: num(info.decimals) ?? num(supply.decimals),
      // Raw integer supply stays a string: it can exceed Number.MAX_SAFE_INTEGER.
      supplyRaw: supply.amount != null ? String(supply.amount) : (info.supply != null ? String(info.supply) : null),
      supplyUiAmount: num(supply.uiAmount),
      supplyUiAmountString: supply.uiAmountString ?? null,
      // null authority = disabled (renounced / never set); an address = enabled.
      mintAuthority: info.mintAuthority ?? null,
      freezeAuthority: info.freezeAuthority ?? null,
      source: "Solana JSON-RPC getTokenSupply + getAccountInfo (read-only)",
    };
  } catch (err) {
    return {
      status: "error",
      network: "solana-mainnet-beta",
      endpoint,
      error: String(err?.message || err),
      source: "Solana JSON-RPC getTokenSupply + getAccountInfo (read-only)",
    };
  }
}

const authorityState = (address) => (address ? "yes" : "no");
const pctDiff = (a, b) => (a == null || b == null || b === 0 ? null : round(((a - b) / Math.abs(b)) * 100));

/**
 * Cross-check on-chain mint data against the CoinGecko summary fields.
 * Pure function; returns nulls (not zeroes) wherever a side is missing.
 */
export function buildOnchainCrossCheck(onchain, summary = {}) {
  if (!onchain || onchain.status !== "ok") return null;
  const supply = onchain.supplyUiAmount;
  const zeroSupply = supply === 0;
  // A zero on-chain supply (e.g. the wrapped-SOL mint) makes price × supply
  // meaningless as an FDV, so report it as not applicable instead of $0.
  const impliedFdvUsd = !zeroSupply && supply != null && summary.priceUsd != null
    ? round(supply * summary.priceUsd)
    : null;
  const cgDecimals = num(summary.decimals);
  return {
    impliedFdvUsd,
    coingeckoFdvUsd: summary.fdvUsd ?? null,
    impliedFdvVsCoingeckoFdvPercentage: pctDiff(impliedFdvUsd, summary.fdvUsd),
    onchainSupplyUiAmount: supply,
    coingeckoNormalizedTotalSupply: summary.normalizedTotalSupply ?? null,
    supplyVsCoingeckoPercentage: zeroSupply ? null : pctDiff(supply, summary.normalizedTotalSupply),
    zeroSupply,
    decimalsOnchain: onchain.decimals,
    decimalsCoingecko: cgDecimals,
    decimalsMatch: onchain.decimals == null || cgDecimals == null ? null : onchain.decimals === cgDecimals,
    mintAuthorityOnchain: authorityState(onchain.mintAuthority),
    mintAuthorityCoingecko: summary.mintAuthority ?? null,
    mintAuthorityMatch: summary.mintAuthority == null ? null : authorityState(onchain.mintAuthority) === summary.mintAuthority,
    freezeAuthorityOnchain: authorityState(onchain.freezeAuthority),
    freezeAuthorityCoingecko: summary.freezeAuthority ?? null,
    freezeAuthorityMatch: summary.freezeAuthority == null ? null : authorityState(onchain.freezeAuthority) === summary.freezeAuthority,
    note: zeroSupply
      ? "On-chain supply is 0 (as with the wrapped-SOL mint), so implied FDV and supply comparison are not applicable."
      : "Implied FDV = CoinGecko price × on-chain ui supply; compare with CoinGecko FDV rather than treating either as exact.",
  };
}
