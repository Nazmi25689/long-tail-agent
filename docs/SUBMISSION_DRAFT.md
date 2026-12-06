# Long Tail 提交文案草稿（未提交）

## 英文标题

Long Tail — Solana Token Due-Diligence Agent powered by CoinGecko

## 英文简介（可直接改用）

Long Tail is a Solana token due-diligence agent built around CoinGecko onchain data. Paste a Solana mint address and the agent calls four CoinGecko endpoints — token data with top pools, token info, top holders, and daily OHLCV — then turns the returned fields into an explainable review brief.

Instead of a black-box “safe / unsafe” label, every report shows a transparent review score with a five-part breakdown: liquidity, holder concentration, authority and sellability, market quality, and data completeness. Each risk flag includes the evidence, why it matters, the deduction, the CoinGecko source, and the next check a human should run. Positive checks are shown separately, and missing API fields are labelled “not returned” rather than converted to zero or treated as safe.

One detail matters for Solana tokens: raw top-10 holder share can be dominated by LP or pool wallets. Long Tail therefore keeps the raw share visible, shows how much is explained by CoinGecko holder labels, and scores concentration on the effective unlabeled share. In the Wrapped SOL verification run, raw top-10 share was 59.59%, labeled wallets explained 32.03%, and the effective unlabeled share was 27.56%.

The second iteration adds 2–4 token comparison under identical rules, browser-local risk-change snapshots, and Markdown/JSON/CSV/print exports. History is local to the browser and alerts are generated only when a mint is re-run; it is not background monitoring.

The agent does not trade, connect a wallet, sign transactions, or move funds. It is a research workflow for deciding what to verify next before acting.

## CoinGecko 使用说明

- `GET /onchain/networks/solana/tokens/{address}?include=top_pools&include_composition=true`：价格、FDV、市值、总储备、成交量与 Solana DEX 池。
- `GET /onchain/networks/solana/tokens/{address}/info`：GT Score、持有人分布、mint/freeze authority、honeypot、开发者持仓。
- `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=10`：前十钱包、标签、占比与价值。
- `GET /onchain/networks/solana/tokens/{address}/ohlcv/day?aggregate=1&limit=30`：最具流动性池的日线 OHLCV。
- 报告底部展示完整 source trail；单接口失败时仍用其余数据生成报告并明确标注失败。
- API key 只在服务端环境变量中读取，浏览器不接触 key，仓库只保留 `.env.example`。

## Solana 使用说明

输入是 Solana mint 地址，所有 CoinGecko 请求都限定 `network=solana`。池、储备、持有人、权限标记与 OHLCV 均来自 Solana DEX 活动。研究流程不需要连接钱包或签名交易。

## 演示视频脚本（3 分钟内）

1. 0:00–0:20：说明问题——Solana 长尾代币信息分散，原始指标容易误读。
2. 0:20–0:45：粘贴 Wrapped SOL mint 地址，运行尽调。
3. 0:45–1:20：展示 review score、五维拆解、数据完整度与正向检查。
4. 1:20–1:55：重点讲 raw top-10 59.59%、labeled 32.03%、effective unlabeled 27.56%，说明为什么不能只看原始集中度。
5. 1:55–2:20：展示 Wrapped SOL 与 USD Coin 多币对比和 CSV 导出。
6. 2:20–2:45：展示本地历史、风险变化提醒与 Markdown/JSON 导出，说明历史只存浏览器。
7. 2:45–3:00：展示 source trail；强调不交易、不连钱包、不是投资建议。

## 提交前仍需 Fox 确认

- [ ] 公开 GitHub 仓库
- [ ] 录制并上传演示视频
- [ ] 在 Superteam Earn 正式提交
- [ ] 提交前用本地服务端环境变量再跑一次并复核截图
