import test from "node:test";
import assert from "node:assert/strict";
import { buildComparison, compareSnapshots, comparisonToCsv, reportToMarkdown, snapshotReport } from "../src/insights.mjs";

const report=(score,reserve,risks)=>({
  retrievedAt:"2026-12-06T00:00:00Z",reviewScore:score,verdict:{label:"Review"},methodology:"Rules",
  summary:{address:"So11111111111111111111111111111111111111112",symbol:"SOL",name:"Wrapped SOL",priceUsd:100,fdvUsd:1000,totalReserveUsd:reserve,effectiveTop10Percentage:20,holderCount:1000,gtScore:80},
  risks,scoreBreakdown:[{label:"Liquidity",score:90,flagCount:1,deduction:10}],dataCompleteness:{label:"4/4",endpointsOk:4,endpointsTotal:4,missingFields:[]},sources:[{status:"ok",endpoint:"GET token"}],
});

test("snapshot comparison creates risk-change alerts",()=>{
  const before=snapshotReport(report(80,100000,[{level:"medium",category:"market",title:"Old",deduction:10}]));
  const after=snapshotReport({...report(60,60000,[{level:"high",category:"liquidity",title:"New",deduction:25}]),retrievedAt:"2026-12-07T00:00:00Z"});
  const change=compareSnapshots(before,after);
  assert.equal(change.available,true);
  assert.equal(change.changes.reviewScore,-20);
  assert.ok(change.alerts.some(a=>a.title.includes("dropped")));
  assert.ok(change.alerts.some(a=>a.title.includes("reserves fell")));
  assert.ok(change.newRisks.length===1&&change.resolvedRisks.length===1);
});

test("comparison and exports preserve sourced metrics",()=>{
  const a=report(80,100000,[]),b={...report(60,50000,[{level:"high",category:"liquidity",title:"Thin",deduction:25}]),summary:{...report(60,50000,[]).summary,address:"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",symbol:"USDC"}};
  const comparison=buildComparison([a,b]);
  assert.equal(comparison.count,2);
  assert.equal(comparison.highestReviewScore.symbol,"SOL");
  assert.match(comparisonToCsv(comparison),/"SOL"/);
  assert.match(reportToMarkdown(a),/Data by CoinGecko/);
  assert.match(reportToMarkdown(a),/not a safety rating/);
});
