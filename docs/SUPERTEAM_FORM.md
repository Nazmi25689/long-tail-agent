# Long Tail Superteam 提交表单（已确认，待链接）

- 赛道：Long Tail: AI Agents with CoinGecko Data
- 官方页面：https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/
- 截止：2026-12-16 07:59（Asia/Shanghai）
- 标题：Long Tail — Solana Token Due-Diligence Agent powered by CoinGecko
- 公开 GitHub 仓库：待连接 GitHub 后创建
- 在线演示：待连接免费部署平台并由 Fox 设置服务端 `COINGECKO_API_KEY` 后生成
- 演示视频：本地已准备 `docs/demo-video.mp4`（110 秒、1920×1080）；待上传 YouTube、Loom 或 X 后填公开链接

## 项目介绍（英文）

Long Tail is a Solana token due-diligence agent built around CoinGecko onchain data. Paste a Solana mint address and the agent calls four CoinGecko endpoints — token data with top pools, token info, top holders, and daily OHLCV — then turns the returned fields into an explainable review brief. It can also compare 2–4 mints under identical rules.

Instead of a black-box “safe / unsafe” label, every report shows a transparent review score with a five-part breakdown: liquidity, holder concentration, authority and sellability, market quality, and data completeness. Each risk flag includes the evidence, why it matters, the deduction, the CoinGecko source, and the next check a human should run. Positive checks are shown separately, and missing API fields are labelled “not returned” rather than converted to zero or treated as safe.

For Solana tokens, raw top-10 holder share can be dominated by LP or pool wallets. Long Tail keeps the raw share visible, shows how much is explained by CoinGecko holder labels, and scores concentration on the effective unlabeled share.

The agent does not trade, connect a wallet, sign transactions, or move funds. It is a research workflow for deciding what to verify next before acting.

## CoinGecko 使用

CoinGecko is the core data source. Server-side calls use token data with top pools, token info, top holders, and daily OHLCV for Solana. These fields drive price/FDV, DEX reserves, holder concentration, mint/freeze authority, honeypot flag, GT Score, developer holding, market-quality checks, and the source trail shown in every report.

## Solana 使用

The input is a Solana mint address and every CoinGecko request is scoped to the Solana network. Pools, reserves, holders, authority flags, and OHLCV come from Solana DEX activity. No wallet connection or transaction signing is required for this research workflow.

## 提交前核对

- [x] Fox 已确认公开仓库、在线演示、正式视频和最终提交
- [x] 官方提交要求已核对
- [x] 本地无 `.env`、API key 或凭据文件；`.env.example` 不含真实 key
- [x] 单元测试 7/7 通过
- [x] 110 秒演示视频已准备
- [ ] GitHub 连接并创建公开仓库
- [ ] 免费部署并设置服务端环境变量
- [ ] 视频上传至 YouTube、Loom 或 X
- [ ] Superteam 表单填入三个链接并提交
