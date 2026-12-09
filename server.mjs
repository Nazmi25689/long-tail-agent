import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildReport, isSolanaAddress } from "./src/report.mjs";
import { buildComparison } from "./src/insights.mjs";
import { fetchSolanaMint } from "./src/solana.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
if (existsSync(join(root, ".env"))) {
  for (const line of readFileSync(join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}
const port = Number(process.env.PORT || 4173);
const apiKey = process.env.COINGECKO_API_KEY || "";
const base = (process.env.COINGECKO_API_BASE || "https://pro-api.coingecko.com/api/v3").replace(/\/$/, "");

const send = (res, status, body, type = "application/json; charset=utf-8") => {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(type.startsWith("application/json") ? JSON.stringify(body) : body);
};

async function cg(path) {
  const response = await fetch(`${base}${path}`, {
    headers: { accept: "application/json", "x-cg-pro-api-key": apiKey },
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let json;
  try { json = JSON.parse(text); } catch { /* A non-JSON body is never a successful source. */ }
  if (!response.ok) {
    const err = new Error(json?.status?.error_message || json?.error || `CoinGecko HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  const attributes = json?.data?.attributes;
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) {
    const err = new Error("CoinGecko returned an invalid data response.");
    err.status = 502;
    throw err;
  }
  return json;
}

async function analyze(address, ticker) {
  const a = encodeURIComponent(address);
  const calls = [
    ["token", `/onchain/networks/solana/tokens/${a}?include=top_pools&include_composition=true`],
    ["info", `/onchain/networks/solana/tokens/${a}/info`],
    ["holders", `/onchain/networks/solana/tokens/${a}/top_holders?holders=10`],
    ["ohlcv", `/onchain/networks/solana/tokens/${a}/ohlcv/day?aggregate=1&limit=30`],
  ];
  // Read-only Solana RPC runs alongside CoinGecko; fetchSolanaMint never
  // throws, so an RPC failure degrades to report.onchain.status="error".
  const [settled, onchain] = await Promise.all([
    Promise.allSettled(calls.map(([, path]) => cg(path))),
    fetchSolanaMint(address),
  ]);
  const data = {};
  const sources = calls.map(([name, path], idx) => {
    const r = settled[idx];
    if (r.status === "fulfilled") data[name] = r.value;
    return {
      name,
      endpoint: `GET ${path.replace(a, "{address}")}`,
      status: r.status === "fulfilled" ? "ok" : "error",
      ...(r.status === "rejected" ? { error: String(r.reason?.message || r.reason) } : {}),
    };
  });
  if (!data.token && !data.info) {
    const err = new Error("CoinGecko returned neither token data nor token info for this address.");
    err.status = 502;
    err.sources = sources;
    throw err;
  }
  sources.push({
    name: "solana-rpc",
    endpoint: "Solana JSON-RPC getTokenSupply + getAccountInfo (mainnet-beta, read-only)",
    status: onchain.status === "ok" ? "ok" : "error",
    ...(onchain.status !== "ok" ? { error: onchain.error } : {}),
  });
  return buildReport({ address, ticker, ...data, onchain, sources, retrievedAt: new Date().toISOString() });
}

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" };
export const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === "/api/health") return send(res, 200, { ok: true, configured: Boolean(apiKey), network: "solana", solanaRpc: "mainnet-beta (read-only)" });
    if ((url.pathname === "/api/analyze" || url.pathname === "/api/compare") && req.method === "POST") {
      if (!apiKey) return send(res, 503, { error: "COINGECKO_API_KEY is not configured. Copy .env.example to .env and add the Analyst key locally; no sample data is shown instead." });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) return send(res, 413, { error: "Request body too large." });
      }
      const payload = JSON.parse(body || "{}");
      if (url.pathname === "/api/compare") {
        const addresses = [...new Set((Array.isArray(payload.addresses) ? payload.addresses : []).map(x => String(x).trim()).filter(Boolean))];
        if (addresses.length < 2 || addresses.length > 4) return send(res, 400, { error: "Compare 2–4 unique Solana mint addresses." });
        if (!addresses.every(isSolanaAddress)) return send(res, 400, { error: "Every comparison entry must be a valid Solana mint address (base58, 32–44 characters)." });
        const settled = await Promise.allSettled(addresses.map(address => analyze(address, "")));
        const reports = [], failures = [];
        settled.forEach((result, index) => {
          if (result.status === "fulfilled") reports.push(result.value);
          else failures.push({ address: addresses[index], error: String(result.reason?.message || result.reason), sources: result.reason?.sources });
        });
        if (!reports.length) return send(res, 502, { error: "CoinGecko returned no usable report for the comparison set.", failures });
        return send(res, 200, { comparison: buildComparison(reports), reports, failures });
      }
      const { address = "", ticker = "" } = payload;
      if (!isSolanaAddress(address)) return send(res, 400, { error: "Enter a valid Solana mint address (base58, 32–44 characters)." });
      return send(res, 200, await analyze(address.trim(), String(ticker).trim().slice(0, 20)));
    }
    const rel = url.pathname === "/" ? "index.html" : normalize(url.pathname).replace(/^\/+/, "");
    if (rel.includes("..")) return send(res, 400, { error: "Bad path" });
    const file = join(root, "public", rel);
    return send(res, 200, await readFile(file), types[extname(file)] || "application/octet-stream");
  } catch (err) {
    return send(res, err.status || 500, { error: String(err.message || err), sources: err.sources });
  }
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(port, () => console.log(`Long Tail Agent listening on http://localhost:${port} (CoinGecko key ${apiKey ? "configured" : "missing"})`));
}
