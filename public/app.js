const $ = (id) => document.getElementById(id);
const money = (v) => v == null ? "Not returned" : "$" + Number(v).toLocaleString(undefined, { maximumFractionDigits: v < 1 ? 8 : 2 });
const pct = (v) => v == null ? "Not returned" : Number(v).toFixed(2) + "%";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shortMint = (address) => address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address;
let currentReport = null, currentChange = null, currentComparison = null;
const HISTORY_KEY = "long-tail-snapshots-v1";
const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; } };
const saveHistory = (rows) => localStorage.setItem(HISTORY_KEY, JSON.stringify(rows.slice(0, 50)));
function snapshot(report) {
  const s = report.summary || {};
  return { address: s.address, symbol: s.symbol, name: s.name, retrievedAt: report.retrievedAt, reviewScore: report.reviewScore, verdict: report.verdict?.label, priceUsd: s.priceUsd, totalReserveUsd: s.totalReserveUsd, effectiveTop10Percentage: s.effectiveTop10Percentage, holderCount: s.holderCount, gtScore: s.gtScore, highRiskCount: report.risks.filter(r => r.level === "high").length, riskTitles: report.risks.map(r => `${r.category}:${r.title}`) };
}
function compareSnapshot(previous, current) {
  if (!previous) return { available: false, alerts: [] };
  const alerts = [], scoreDelta = current.reviewScore - previous.reviewScore;
  if (scoreDelta <= -10) alerts.push({ level: "high", title: "Review score dropped materially", detail: `${previous.reviewScore} → ${current.reviewScore} (${scoreDelta})` });
  else if (scoreDelta < 0) alerts.push({ level: "medium", title: "Review score declined", detail: `${previous.reviewScore} → ${current.reviewScore} (${scoreDelta})` });
  else if (scoreDelta > 0) alerts.push({ level: "positive", title: "Review score improved", detail: `${previous.reviewScore} → ${current.reviewScore} (+${scoreDelta})` });
  const before = new Set(previous.riskTitles || []), after = new Set(current.riskTitles || []);
  [...after].filter(x => !before.has(x)).forEach(x => alerts.push({ level: "medium", title: "New risk flag", detail: x.split(":").slice(1).join(":") }));
  [...before].filter(x => !after.has(x)).forEach(x => alerts.push({ level: "positive", title: "Risk flag no longer triggered", detail: x.split(":").slice(1).join(":") }));
  if (previous.totalReserveUsd && current.totalReserveUsd != null) {
    const change = (current.totalReserveUsd / previous.totalReserveUsd - 1) * 100;
    if (change <= -25) alerts.push({ level: "high", title: "Returned reserves fell sharply", detail: `${change.toFixed(1)}% since previous snapshot` });
    else if (change <= -10) alerts.push({ level: "medium", title: "Returned reserves declined", detail: `${change.toFixed(1)}% since previous snapshot` });
  }
  if (previous.effectiveTop10Percentage != null && current.effectiveTop10Percentage != null && current.effectiveTop10Percentage - previous.effectiveTop10Percentage >= 5) alerts.push({ level: "medium", title: "Effective concentration increased", detail: `+${(current.effectiveTop10Percentage - previous.effectiveTop10Percentage).toFixed(2)} percentage points` });
  return { available: true, previousRetrievedAt: previous.retrievedAt, scoreDelta, alerts };
}
function renderHistory() {
  const rows = loadHistory();
  $("history-empty").hidden = rows.length > 0;
  $("history-table").innerHTML = rows.length ? `<tr><th>Token</th><th>Snapshot</th><th>Score</th><th>Reserve</th><th>Effective top-10</th><th>High flags</th></tr>` + rows.map(r => `<tr><td>${esc(r.symbol || r.name || "Token")}<br><code>${esc(r.address)}</code></td><td>${esc(new Date(r.retrievedAt).toLocaleString())}</td><td>${esc(r.reviewScore)}</td><td>${money(r.totalReserveUsd)}</td><td>${pct(r.effectiveTop10Percentage)}</td><td>${esc(r.highRiskCount)}</td></tr>`).join("") : "";
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function reportMarkdown(report, change) {
  const s = report.summary;
  const oc = report.onchain || {}, cc = oc.crossCheck || {};
  const onchainLines = oc.status === "ok"
    ? ["## On-chain check (Solana RPC, read-only)", "", `- On-chain supply: ${oc.supplyUiAmountString ?? oc.supplyUiAmount ?? "Not returned"} (decimals ${oc.decimals ?? "Not returned"}, slot ${oc.slot ?? "Not returned"})`, `- Mint authority: ${oc.mintAuthority ?? "disabled (null)"} · Freeze authority: ${oc.freezeAuthority ?? "disabled (null)"}`, `- Implied FDV (price × on-chain supply): ${cc.impliedFdvUsd ?? "Not applicable"} USD vs CoinGecko FDV ${cc.coingeckoFdvUsd ?? "Not returned"} USD`, `- Supply vs CoinGecko: ${cc.supplyVsCoingeckoPercentage ?? "Not returned"}%`, ""]
    : ["## On-chain check (Solana RPC, read-only)", "", `- Status: ${oc.status || "unavailable"}${oc.error ? ` — ${oc.error}` : ""} (CoinGecko report unaffected)`, ""];
  return [`# Long Tail due-diligence report — ${s.symbol || "Solana token"}`, "", `- Mint: \`${s.address}\``, `- Retrieved: ${report.retrievedAt}`, `- Review score: ${report.reviewScore} (${report.verdict?.label || ""})`, `- Data completeness: ${report.dataCompleteness?.label || "Not returned"}`, "", "> Rule-based review prompt, not a safety rating or investment advice. Data by CoinGecko.", "", "## Key metrics", "", `- Price USD: ${s.priceUsd ?? "Not returned"}`, `- FDV USD: ${s.fdvUsd ?? "Not returned"}`, `- Total reserve USD: ${s.totalReserveUsd ?? "Not returned"}`, `- Effective unlabeled top-10: ${s.effectiveTop10Percentage ?? "Not returned"}%`, `- Holders: ${s.holderCount ?? "Not returned"}`, `- GT Score: ${s.gtScore ?? "Not returned"}`, "", ...onchainLines, "## Risk flags", "", ...report.risks.flatMap(r => [`### ${r.level} · ${r.title} (−${r.deduction})`, `- Evidence: ${r.evidence}`, `- Why: ${r.why}`, `- Next check: ${r.nextCheck}`, `- Source: ${r.source}`, ""]), ...(change?.available ? ["## Change since previous local snapshot", "", `- Previous: ${change.previousRetrievedAt}`, `- Score change: ${change.scoreDelta}`, ...change.alerts.map(a => `- ${a.level}: ${a.title} — ${a.detail}`), ""] : []), "## Source trail", "", ...report.sources.map(x => `- ${x.status}: \`${x.endpoint}\``), "", report.methodology].join("\n");
}
function comparisonCsv(comparison) {
  const headers = ["symbol","name","address","reviewScore","verdict","priceUsd","fdvUsd","totalReserveUsd","effectiveTop10Percentage","holderCount","gtScore","highRiskCount","riskCount","endpointsOk","endpointsTotal","onchainStatus","onchainSupplyUiAmount","onchainDecimals","mintAuthorityOnchain","freezeAuthorityOnchain","impliedFdvUsd","supplyVsCoingeckoPercentage"];
  const cell = v => `"${String(v ?? "").replaceAll('"', '""')}"`;
  return [headers.join(","), ...comparison.rows.map(r => headers.map(h => cell(r[h])).join(","))].join("\n") + "\n";
}

fetch("/api/health").then(r => r.json()).then(h => {
  $("config").textContent = h.configured ? "CoinGecko data source configured · Solana RPC mainnet-beta (read-only)" : "CoinGecko key missing — copy .env.example to .env and add COINGECKO_API_KEY locally";
  $("config").className = "config " + (h.configured ? "ok" : "missing");
}).catch(() => { $("config").textContent = "Server health check failed"; });

function metric(label, value, source) {
  return `<div class="metric"><small>${esc(label)}</small><strong>${esc(value)}</strong><em>${esc(source)}</em></div>`;
}
function renderOnchain(report) {
  const oc = report.onchain || {};
  if (oc.status !== "ok") {
    return `<p>Solana RPC check ${esc(oc.status || "unavailable")}${oc.error ? `: ${esc(oc.error)}` : ""}. The CoinGecko report is unaffected.</p>`;
  }
  const cc = oc.crossCheck || {};
  const authority = (v) => v ? v : "Disabled (null)";
  const match = (v) => v == null ? "CoinGecko not returned" : v ? "matches CoinGecko" : "differs from CoinGecko";
  return `<div class="grid">` + [
    metric("On-chain supply", oc.supplyUiAmountString ?? oc.supplyUiAmount ?? "Not returned", `Solana RPC getTokenSupply · raw ${oc.supplyRaw ?? "not returned"}`),
    metric("Decimals (on-chain)", oc.decimals ?? "Not returned", `CoinGecko: ${cc.decimalsCoingecko ?? "not returned"} · ${match(cc.decimalsMatch)}`),
    metric("Mint authority (on-chain)", authority(oc.mintAuthority), `Solana RPC getAccountInfo · ${match(cc.mintAuthorityMatch)}`),
    metric("Freeze authority (on-chain)", authority(oc.freezeAuthority), `Solana RPC getAccountInfo · ${match(cc.freezeAuthorityMatch)}`),
    metric("Implied FDV", cc.impliedFdvUsd == null ? "Not applicable" : money(cc.impliedFdvUsd), "CoinGecko price × on-chain supply"),
    metric("CoinGecko FDV", money(cc.coingeckoFdvUsd), `Implied vs CoinGecko: ${pct(cc.impliedFdvVsCoingeckoFdvPercentage)}`),
    metric("Supply vs CoinGecko", pct(cc.supplyVsCoingeckoPercentage), `CoinGecko normalized supply: ${cc.coingeckoNormalizedTotalSupply ?? "not returned"}`),
    metric("Mint program", oc.program || oc.programId || "Not returned", `Slot ${oc.slot ?? "not returned"} · ${oc.endpoint || "Solana mainnet-beta RPC"}`),
  ].join("") + `</div>` + (cc.note ? `<p class="source">${esc(cc.note)}</p>` : "");
}
function drawChart(candles) {
  const c = $("chart"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  if (!candles.length) { ctx.fillStyle = "#4c5d76"; ctx.font = "24px sans-serif"; ctx.fillText("OHLCV not returned", 30, 60); return; }
  const vals = candles.map(x => x.close), min = Math.min(...vals), max = Math.max(...vals), pad = (max - min || max || 1) * .12;
  ctx.strokeStyle = "#13294b"; ctx.lineWidth = 4; ctx.beginPath();
  candles.forEach((x, i) => {
    const px = 28 + i * (c.width - 56) / Math.max(1, candles.length - 1);
    const py = c.height - 28 - (x.close - min + pad) / (max - min + pad * 2) * (c.height - 56);
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  });
  ctx.stroke();
  ctx.fillStyle = "#4c5d76"; ctx.font = "18px sans-serif";
  ctx.fillText(money(max), 28, 30); ctx.fillText(money(min), 28, c.height - 12);
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = e.target.querySelector("button");
  button.disabled = true; $("status").textContent = "Pulling CoinGecko data and read-only Solana RPC mint check…"; $("result").hidden = true;
  try {
    const r = await fetch("/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: $("address").value, ticker: $("ticker").value }) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    currentReport = data;
    const history = loadHistory();
    const previous = history.find(x => x.address === data.summary.address);
    const snap = snapshot(data);
    currentChange = compareSnapshot(previous, snap);
    saveHistory([snap, ...history]);
    renderHistory();
    $("change-alerts").innerHTML = currentChange.available
      ? `<h4>Change since ${esc(new Date(currentChange.previousRetrievedAt).toLocaleString())}</h4>` + (currentChange.alerts.length ? currentChange.alerts.map(a => `<div class="change-alert ${esc(a.level)}"><b>${esc(a.title)}</b><span>${esc(a.detail)}</span></div>`).join("") : `<p>No material risk-change alert triggered.</p>`)
      : `<p>First local snapshot saved for this mint. Re-run later to compare risk changes.</p>`;
    const s = data.summary;
    $("symbol").textContent = s.symbol || "SOLANA TOKEN";
    $("name").textContent = s.name || "Unnamed token";
    $("mint").textContent = s.address;
    $("description").textContent = s.description || "No description returned by CoinGecko token info.";
    $("score").textContent = data.reviewScore;
    $("verdict").textContent = data.verdict?.label || "";
    $("completeness").textContent = (data.dataCompleteness?.label || "") + (data.dataCompleteness?.missingFields?.length ? ` · Missing: ${data.dataCompleteness.missingFields.join(", ")}` : "");
    $("breakdown").innerHTML = (data.scoreBreakdown || []).map(b => `<div class="breakrow"><span>${esc(b.label)}</span><div class="bar"><i style="width:${b.score}%"></i></div><b>${b.score}</b><small>${b.flagCount} flag(s), −${b.deduction}</small></div>`).join("");
    $("positives").innerHTML = (data.positiveChecks || []).map(c => `<div class="positive"><b>✓ ${esc(c.title)}</b><span>${esc(c.evidence)}</span></div>`).join("");
    $("metrics").innerHTML = [
      metric("Price", money(s.priceUsd), "CoinGecko token data"),
      metric("FDV", money(s.fdvUsd), "CoinGecko token data"),
      metric("Market cap", money(s.marketCapUsd), "CoinGecko token data"),
      metric("24h volume", money(s.volume24hUsd), "CoinGecko token data"),
      metric("24h change", pct(s.priceChange24h), "CoinGecko token data"),
      metric("Holders", s.holderCount?.toLocaleString() ?? "Not returned", "CoinGecko token info (beta)"),
      metric("Top-10 share (raw)", pct(s.top10Percentage), "CoinGecko holders distribution"),
      metric("Top-10 effective unlabeled", pct(s.effectiveTop10Percentage), `Labeled wallets explain ${pct(s.labeledTop10Percentage)}`),
      metric("Total reserve", money(s.totalReserveUsd), "CoinGecko token data / top pools"),
      metric("FDV / top-pool reserve", s.fdvToTopPoolReserveRatio == null ? "Not returned" : s.fdvToTopPoolReserveRatio.toFixed(1) + "×", "Derived from CoinGecko fields"),
      metric("GT Score", s.gtScore?.toFixed(1) ?? "Not returned", "CoinGecko token info"),
      metric("Mint authority", s.mintAuthority ?? "Not returned", "CoinGecko token info"),
      metric("Freeze authority", s.freezeAuthority ?? "Not returned", "CoinGecko token info"),
      metric("Honeypot", String(s.isHoneypot ?? "Not returned"), "CoinGecko token info"),
      metric("Developer holding", pct(s.developerHoldingPercentage), "CoinGecko token info"),
    ].join("");
    $("onchain").innerHTML = renderOnchain(data);
    drawChart(data.candles);
    const ms = data.marketStats || {};
    $("marketstats").textContent = `${ms.candleCount ?? 0} daily candle(s) returned · period change ${pct(ms.periodChangePercentage)} · daily volatility ${pct(ms.dailyVolatilityPercentage)} · max drawdown ${pct(ms.maxDrawdownPercentage)}`;
    $("risks").innerHTML = data.risks.map(r => `<div class="risk ${esc(r.level)}"><b>${esc(r.level)} · ${esc(r.category || "")} · ${esc(r.title)} <span class="deduct">−${esc(r.deduction ?? "")}</span></b><p><strong>Evidence:</strong> ${esc(r.evidence)}</p><p><strong>Why:</strong> ${esc(r.why || "")}</p><p><strong>Next check:</strong> ${esc(r.nextCheck || "")}</p><p class="source">Source: ${esc(r.source)}</p></div>`).join("");
    $("methodology").textContent = data.methodology;
    $("pools").innerHTML = `<tr><th>Pool</th><th>DEX</th><th>Reserve</th><th>24h volume</th><th>Created</th><th>Locked liquidity</th></tr>` +
      (data.pools.map(p => `<tr><td>${esc(p.name || p.address)}</td><td>${esc(p.dex || "Not returned")}</td><td>${money(p.reserveUsd)}</td><td>${money(p.volume24hUsd)}</td><td>${esc(p.createdAt || "Not returned")}</td><td>${pct(p.lockedLiquidityPercentage)}</td></tr>`).join("") || `<tr><td colspan="6">No pools returned.</td></tr>`);
    $("holders").innerHTML = `<tr><th>Rank</th><th>Wallet</th><th>Label</th><th>Share</th><th>Value</th></tr>` +
      (data.holders.map(h => `<tr><td>${esc(h.rank)}</td><td><code>${esc(h.address)}</code></td><td>${esc(h.label || "—")}</td><td>${pct(h.percentage)}</td><td>${money(h.valueUsd)}</td></tr>`).join("") || `<tr><td colspan="5">Top holders not returned.</td></tr>`);
    $("sources").innerHTML = data.sources.map(s => `<li><span class="pill ${esc(s.status)}">${esc(s.status)}</span> <code>${esc(s.endpoint)}</code>${s.error ? `: ${esc(s.error)}` : ""}</li>`).join("");
    $("retrieved").textContent = new Date(data.retrievedAt).toLocaleString();
    $("status").textContent = "";
    $("result").hidden = false;
  } catch (err) {
    $("status").textContent = err.message;
  } finally { button.disabled = false; }
});

$("export-md").addEventListener("click", () => currentReport && download(`long-tail-${currentReport.summary.symbol || "report"}.md`, reportMarkdown(currentReport, currentChange), "text/markdown"));
$("export-json").addEventListener("click", () => currentReport && download(`long-tail-${currentReport.summary.symbol || "report"}.json`, JSON.stringify({ report: currentReport, change: currentChange }, null, 2), "application/json"));
$("print-report").addEventListener("click", () => window.print());
$("clear-history").addEventListener("click", () => { localStorage.removeItem(HISTORY_KEY); renderHistory(); });
$("export-compare-csv").addEventListener("click", () => currentComparison && download("long-tail-comparison.csv", comparisonCsv(currentComparison), "text/csv"));
$("export-compare-json").addEventListener("click", () => currentComparison && download("long-tail-comparison.json", JSON.stringify(currentComparison, null, 2), "application/json"));
$("compare-button").addEventListener("click", async () => {
  const addresses = [...new Set($("compare-addresses").value.split(/\s+/).map(x => x.trim()).filter(Boolean))];
  const button = $("compare-button");
  button.disabled = true; $("compare-status").textContent = "Pulling CoinGecko data for each Solana mint…"; $("comparison").hidden = true;
  try {
    const r = await fetch("/api/compare", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ addresses }) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    currentComparison = data.comparison;
    $("comparison-note").textContent = data.comparison.note + (data.failures?.length ? ` ${data.failures.length} mint(s) could not be reported and are listed in the export failures via the API response.` : "");
    $("comparison-table").innerHTML = `<tr><th>Token</th><th>Score</th><th>Verdict</th><th>Price</th><th>FDV</th><th>Implied FDV (RPC)</th><th>Mint / freeze authority (RPC)</th><th>Reserve</th><th>Effective top-10</th><th>Holders</th><th>GT</th><th>High flags</th><th>Data</th></tr>` +
      data.comparison.rows.map(row => `<tr><td><b>${esc(row.symbol || row.name || "Token")}</b><br><code title="${esc(row.address)}">${esc(shortMint(row.address))}</code></td><td><strong>${esc(row.reviewScore)}</strong></td><td>${esc(row.verdict)}</td><td>${money(row.priceUsd)}</td><td>${money(row.fdvUsd)}</td><td>${row.impliedFdvUsd == null ? "Not applicable" : money(row.impliedFdvUsd)}</td><td>${row.onchainStatus === "ok" ? `${esc(row.mintAuthorityOnchain)} / ${esc(row.freezeAuthorityOnchain)}` : esc(row.onchainStatus || "unavailable")}</td><td>${money(row.totalReserveUsd)}</td><td>${pct(row.effectiveTop10Percentage)}</td><td>${row.holderCount?.toLocaleString() ?? "Not returned"}</td><td>${row.gtScore?.toFixed(1) ?? "Not returned"}</td><td>${esc(row.highRiskCount)} / ${esc(row.riskCount)}</td><td>${esc(row.endpointsOk)}/${esc(row.endpointsTotal)}</td></tr>`).join("");
    $("comparison").hidden = false;
    $("export-compare-csv").disabled = false;
    $("export-compare-json").disabled = false;
    $("compare-status").textContent = data.failures?.length ? data.failures.map(f => `${f.address}: ${f.error}`).join("\n") : "";
  } catch (err) {
    $("compare-status").textContent = err.message;
  } finally { button.disabled = false; }
});
renderHistory();

const params = new URLSearchParams(location.search);
if (params.get("address")) $("address").value = params.get("address");
if (params.get("ticker")) $("ticker").value = params.get("ticker");
if (params.get("compare")) $("compare-addresses").value = params.get("compare").split(",").join("\n");
if (params.get("autorun") === "1") $("form").requestSubmit();
if (params.get("compare_autorun") === "1") $("compare-button").click();
