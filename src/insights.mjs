const valueOrNull=(v)=>v==null||v===""||Number.isNaN(Number(v))?null:Number(v);
const delta=(current,previous)=>current==null||previous==null?null:Number((current-previous).toFixed(4));
const riskKey=(r)=>`${r.category||""}:${r.title||""}`;

export function snapshotReport(report){
  const s=report?.summary??{};
  return {
    address:s.address??null,
    symbol:s.symbol??null,
    name:s.name??null,
    retrievedAt:report?.retrievedAt??null,
    reviewScore:valueOrNull(report?.reviewScore),
    verdict:report?.verdict?.label??null,
    priceUsd:valueOrNull(s.priceUsd),
    fdvUsd:valueOrNull(s.fdvUsd),
    totalReserveUsd:valueOrNull(s.totalReserveUsd),
    topPoolReserveUsd:valueOrNull(s.topPoolReserveUsd),
    effectiveTop10Percentage:valueOrNull(s.effectiveTop10Percentage),
    holderCount:valueOrNull(s.holderCount),
    gtScore:valueOrNull(s.gtScore),
    riskTitles:(report?.risks??[]).map(riskKey),
    highRiskCount:(report?.risks??[]).filter(r=>r.level==="high").length,
    endpointsOk:valueOrNull(report?.dataCompleteness?.endpointsOk),
    endpointsTotal:valueOrNull(report?.dataCompleteness?.endpointsTotal),
  };
}

export function compareSnapshots(previous,current){
  if(!previous||!current||previous.address!==current.address){
    return {available:false,alerts:[],message:"No earlier snapshot for this mint in this browser."};
  }
  const changes={
    reviewScore:delta(current.reviewScore,previous.reviewScore),
    priceUsd:delta(current.priceUsd,previous.priceUsd),
    totalReserveUsd:delta(current.totalReserveUsd,previous.totalReserveUsd),
    effectiveTop10Percentage:delta(current.effectiveTop10Percentage,previous.effectiveTop10Percentage),
    holderCount:delta(current.holderCount,previous.holderCount),
    gtScore:delta(current.gtScore,previous.gtScore),
    highRiskCount:delta(current.highRiskCount,previous.highRiskCount),
  };
  const before=new Set(previous.riskTitles??[]),after=new Set(current.riskTitles??[]);
  const newRisks=[...after].filter(x=>!before.has(x));
  const resolvedRisks=[...before].filter(x=>!after.has(x));
  const alerts=[];
  if(changes.reviewScore!==null&&changes.reviewScore<=-10)alerts.push({level:"high",title:"Review score dropped materially",detail:`${previous.reviewScore} → ${current.reviewScore} (${changes.reviewScore}).`});
  else if(changes.reviewScore!==null&&changes.reviewScore<0)alerts.push({level:"medium",title:"Review score declined",detail:`${previous.reviewScore} → ${current.reviewScore} (${changes.reviewScore}).`});
  else if(changes.reviewScore!==null&&changes.reviewScore>0)alerts.push({level:"positive",title:"Review score improved",detail:`${previous.reviewScore} → ${current.reviewScore} (+${changes.reviewScore}).`});
  if(changes.highRiskCount>0)alerts.push({level:"high",title:"New high-severity risk count",detail:`High flags ${previous.highRiskCount} → ${current.highRiskCount}.`});
  for(const title of newRisks)alerts.push({level:"medium",title:"New risk flag",detail:title.split(":").slice(1).join(":")||title});
  for(const title of resolvedRisks)alerts.push({level:"positive",title:"Risk flag no longer triggered",detail:title.split(":").slice(1).join(":")||title});
  if(previous.totalReserveUsd&&current.totalReserveUsd!==null){
    const pct=(current.totalReserveUsd/previous.totalReserveUsd-1)*100;
    if(pct<=-25)alerts.push({level:"high",title:"Returned reserves fell sharply",detail:`Reserve change ${pct.toFixed(1)}% since the previous snapshot.`});
    else if(pct<=-10)alerts.push({level:"medium",title:"Returned reserves declined",detail:`Reserve change ${pct.toFixed(1)}% since the previous snapshot.`});
  }
  if(changes.effectiveTop10Percentage!==null&&changes.effectiveTop10Percentage>=5)alerts.push({level:"medium",title:"Effective concentration increased",detail:`Effective unlabeled top-10 changed by +${changes.effectiveTop10Percentage.toFixed(2)} percentage points.`});
  return {available:true,previousRetrievedAt:previous.retrievedAt,currentRetrievedAt:current.retrievedAt,changes,newRisks,resolvedRisks,alerts};
}

export function buildComparison(reports){
  const rows=(reports??[]).map(report=>{
    const snap=snapshotReport(report),s=report.summary??{};
    const oc=report.onchain??{},cc=oc.crossCheck??{};
    return {...snap,marketCapUsd:valueOrNull(s.marketCapUsd),volume24hUsd:valueOrNull(s.volume24hUsd),priceChange24h:valueOrNull(s.priceChange24h),fdvToTopPoolReserveRatio:valueOrNull(s.fdvToTopPoolReserveRatio),riskCount:(report.risks??[]).length,missingFields:report.dataCompleteness?.missingFields??[],
      onchainStatus:oc.status??"unavailable",onchainSupplyUiAmount:valueOrNull(oc.supplyUiAmount),onchainDecimals:valueOrNull(oc.decimals),
      mintAuthorityOnchain:oc.status==="ok"?(oc.mintAuthority??"disabled"):null,freezeAuthorityOnchain:oc.status==="ok"?(oc.freezeAuthority??"disabled"):null,
      impliedFdvUsd:valueOrNull(cc.impliedFdvUsd),supplyVsCoingeckoPercentage:valueOrNull(cc.supplyVsCoingeckoPercentage)};
  });
  const ranked=[...rows].sort((a,b)=>(b.reviewScore??-1)-(a.reviewScore??-1));
  return {
    generatedAt:new Date().toISOString(),
    network:"solana",
    count:rows.length,
    rows,
    highestReviewScore:ranked[0]?{address:ranked[0].address,symbol:ranked[0].symbol,reviewScore:ranked[0].reviewScore}:null,
    note:"Comparison uses the same transparent rule score for every mint. A higher score means fewer triggered review flags in returned CoinGecko fields, not that a token is safe. On-chain columns come from read-only Solana mainnet-beta RPC (getTokenSupply/getAccountInfo); implied FDV = CoinGecko price × on-chain ui supply.",
  };
}

const fmt=(v,suffix="")=>v==null?"Not returned":`${v}${suffix}`;
export function onchainMarkdownLines(onchain){
  if(!onchain||onchain.status!=="ok"){
    return [`- Status: ${onchain?.status??"unavailable"}${onchain?.error?` — ${onchain.error}`:""} (CoinGecko report unaffected)`];
  }
  const cc=onchain.crossCheck??{};
  return [
    `- Status: ok (${onchain.endpoint??"Solana mainnet-beta RPC"}, slot ${fmt(onchain.slot)})`,
    `- On-chain supply: ${onchain.supplyUiAmountString??fmt(onchain.supplyUiAmount)} (raw ${fmt(onchain.supplyRaw)}, decimals ${fmt(onchain.decimals)})`,
    `- Mint authority: ${onchain.mintAuthority??"disabled (null)"} · Freeze authority: ${onchain.freezeAuthority??"disabled (null)"}`,
    `- Implied FDV (CoinGecko price × on-chain supply): ${fmt(cc.impliedFdvUsd)} USD vs CoinGecko FDV ${fmt(cc.coingeckoFdvUsd)} USD (${fmt(cc.impliedFdvVsCoingeckoFdvPercentage,"%")})`,
    `- Supply vs CoinGecko normalized supply: ${fmt(cc.supplyVsCoingeckoPercentage,"%")} · Decimals match: ${cc.decimalsMatch==null?"unknown":cc.decimalsMatch}`,
    `- ${cc.note??""}`,
  ];
}
export function reportToMarkdown(report,change=null){
  const s=report.summary??{};
  const lines=[
    `# Long Tail due-diligence report — ${s.symbol||"Solana token"}`,
    "",
    `- Name: ${s.name||"Not returned"}`,
    `- Mint: \`${s.address||"Not returned"}\``,
    `- Retrieved: ${report.retrievedAt||"Not returned"}`,
    `- Review score: ${report.reviewScore} (${report.verdict?.label||""})`,
    `- Data completeness: ${report.dataCompleteness?.label||"Not returned"}`,
    "",
    "> Rule-based review prompt, not a safety rating or investment advice. Data by CoinGecko.",
    "",
    "## Key metrics",
    "",
    "| Metric | Value |",
    "|---|---:|",
    `| Price USD | ${fmt(s.priceUsd)} |`,
    `| FDV USD | ${fmt(s.fdvUsd)} |`,
    `| Total reserve USD | ${fmt(s.totalReserveUsd)} |`,
    `| Effective unlabeled top-10 | ${fmt(s.effectiveTop10Percentage,"%")} |`,
    `| Holders | ${fmt(s.holderCount)} |`,
    `| GT Score | ${fmt(s.gtScore)} |`,
    "",
    "## On-chain check (Solana RPC, read-only)",
    "",
    ...onchainMarkdownLines(report.onchain),
    "",
    "## Score breakdown",
    "",
    ...(report.scoreBreakdown??[]).map(b=>`- ${b.label}: ${b.score} (${b.flagCount} flags, −${b.deduction})`),
    "",
    "## Risk flags",
    "",
    ...(report.risks??[]).flatMap(r=>[
      `### ${r.level} · ${r.title} (−${r.deduction})`,
      `- Evidence: ${r.evidence}`,
      `- Why: ${r.why}`,
      `- Next check: ${r.nextCheck}`,
      `- Source: ${r.source}`,
      "",
    ]),
  ];
  if(change?.available){
    lines.push("## Change since previous local snapshot","",`- Previous: ${change.previousRetrievedAt}`,`- Review-score change: ${fmt(change.changes.reviewScore)}`,...(change.alerts.length?change.alerts.map(a=>`- ${a.level}: ${a.title} — ${a.detail}`):["- No material alert triggered."]),"");
  }
  lines.push("## Source trail","",...(report.sources??[]).map(x=>`- ${x.status}: \`${x.endpoint}\`${x.error?` — ${x.error}`:""}`),"",report.methodology||"");
  return lines.join("\n");
}

const csvCell=(v)=>`"${String(v??"").replaceAll('"','""')}"`;
export function comparisonToCsv(comparison){
  const headers=["symbol","name","address","reviewScore","verdict","priceUsd","fdvUsd","totalReserveUsd","effectiveTop10Percentage","holderCount","gtScore","highRiskCount","riskCount","endpointsOk","endpointsTotal","onchainStatus","onchainSupplyUiAmount","onchainDecimals","mintAuthorityOnchain","freezeAuthorityOnchain","impliedFdvUsd","supplyVsCoingeckoPercentage"];
  return [headers.join(","),...(comparison?.rows??[]).map(row=>headers.map(h=>csvCell(row[h])).join(","))].join("\n")+"\n";
}
