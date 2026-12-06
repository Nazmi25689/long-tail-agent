# Long Tail 正式提交材料包（待 Fox 确认）

> 状态：材料已整理；尚未公开仓库、尚未部署在线演示、尚未提交 Superteam Earn、未付费。
> 截止：2026-12-16 07:59（Asia/Shanghai）。
> 安全边界：本文不包含 API key；不要把 key 写入仓库、截图、视频、日志或提交文案。

## 一、项目介绍

### 中文版

Long Tail 是一个面向 Solana 长尾代币的尽调 Agent。用户输入一个 Solana mint 地址后，系统通过 CoinGecko onchain 数据获取价格、FDV/市值、主要 DEX 流动性池与储备、持仓集中度、mint/freeze authority、honeypot 标记、GT Score、开发者持仓和日线 OHLCV，并生成结构化研究报告；也可以用同一套规则并排比较 2–4 个 mint。

它不输出黑箱式的“安全/不安全”结论。报告把评分拆成流动性、持仓集中度、权限与可卖性、市场质量、数据完整度五部分；每条风险都展示证据、原因、扣分、CoinGecko 来源和下一步人工核查项。正向检查单独列出，接口未返回的字段明确标为未返回，不转换成 0，也不冒充安全。

针对 Solana 常见的 LP/池钱包占比较高问题，报告同时展示原始前十持仓占比、带标签钱包解释的占比和有效未标注占比，并以有效未标注占比参与集中度评分，避免只看原始比例造成误判。

项目只做研究：不交易、不连接钱包、不签名、不动资金，评分不是安全评级，也不是投资建议。

### 英文版（提交表单可直接改用）

Long Tail is a Solana token due-diligence agent built around CoinGecko onchain data. Paste a Solana mint address and the agent calls four CoinGecko endpoints — token data with top pools, token info, top holders, and daily OHLCV — then turns the returned fields into an explainable review brief. It can also compare 2–4 mints under identical rules.

Instead of a black-box “safe / unsafe” label, every report shows a transparent review score with a five-part breakdown: liquidity, holder concentration, authority and sellability, market quality, and data completeness. Each risk flag includes the evidence, why it matters, the deduction, the CoinGecko source, and the next check a human should run. Positive checks are shown separately, and missing API fields are labelled “not returned” rather than converted to zero or treated as safe.

For Solana tokens, raw top-10 holder share can be dominated by LP or pool wallets. Long Tail keeps the raw share visible, shows how much is explained by CoinGecko holder labels, and scores concentration on the effective unlabeled share.

The agent does not trade, connect a wallet, sign transactions, or move funds. It is a research workflow for deciding what to verify next before acting.

## 二、核心亮点

1. **CoinGecko 为核心数据源**：单币报告由四个 CoinGecko onchain 接口驱动，报告底部保留完整 source trail。
2. **Solana 场景明确**：输入为 Solana mint，所有请求限定 Solana 网络，池、储备、持有人、权限和 OHLCV 均来自 Solana DEX 活动。
3. **评分可解释**：五维拆解；每条风险含证据、扣分、来源和下一步核查，不只给总分。
4. **集中度三口径**：原始前十占比、标签钱包解释占比、有效未标注占比同时展示，降低 LP 钱包造成的误读。
5. **缺失数据不造假**：字段未返回就明确标注；单接口失败时报告仍可生成并标明失败来源。
6. **同规则多币对比**：2–4 个 mint 并排比较评分、储备、集中度、持有人、GT Score、风险数和数据完整度。
7. **本地历史与导出**：浏览器本地保存快照，复跑时提示风险变化；支持 Markdown、JSON、CSV 和打印/PDF 导出。
8. **无钱包风险**：不交易、不连钱包、不签名、不动资金；API key 只在服务端环境变量中，浏览器不接触。

## 三、限制说明（提交时如实保留）

- 评分是规则化尽调提示，不是安全评级或投资建议；高分不等于无风险。
- 数据质量取决于 CoinGecko 返回；字段缺失、OHLCV 历史较短或单接口失败时，报告会标注，但结论完整度会下降。
- 持仓标签依赖 CoinGecko 返回的 label；未标注钱包仍可能包含池、托管或团队地址，需要人工复核。
- 历史快照只保存在当前浏览器，不跨设备同步；风险变化只在再次运行同一 mint 时生成，不是后台监控或推送。
- 公开在线演示会消耗 CoinGecko 配额：单币最多 4 个接口请求，四币对比最多 16 个；公开前应确认免费额度，并考虑速率限制或访问控制。
- 当前材料中的截图与无声预览来自真实数据验证；正式演示视频仍需录屏和口播/字幕完成。

## 四、已有材料清单

| 材料 | 路径 | 状态 |
|---|---|---|
| 项目说明 | `README.md` | 已有，含安装、接口、Solana 说明和截图 |
| 提交文案草稿 | `docs/SUBMISSION_DRAFT.md` | 已有 |
| 本材料包 | `docs/SUBMISSION_PACKAGE.md` | 本次整理 |
| 演示镜头表 | `docs/DEMO_VIDEO.md` | 已有 |
| 无声演示预览 | `docs/demo-preview.mp4` | 已有，仅作叙事顺序预览 |
| 桌面报告截图 | `docs/screenshots/01-desktop-report.png` | 已有 |
| 移动报告截图 | `docs/screenshots/02-mobile-report.png` | 已有 |
| 入口页截图 | `docs/screenshots/03-landing.png` | 已有 |
| 多币对比截图 | `docs/screenshots/04-comparison.png` | 已有 |
| 截图说明 | `docs/SCREENSHOTS.md` | 已有 |
| 在线演示准备 | `docs/DEPLOYMENT.md` | 已有，未部署 |

## 五、正式提交清单

### 已完成

- [x] 本地项目可运行，Node.js 20+，无 npm 依赖。
- [x] CoinGecko 四接口真实数据验证完成。
- [x] 单币报告、多币对比、本地快照、报告导出已完成。
- [x] 桌面、移动、入口、多币对比截图已准备。
- [x] README、提交文案、演示镜头表和无声预览已准备。
- [x] API key 不进入前端、截图和材料包；仓库只应保留 `.env.example`。

### 提交前必须确认/完成

- [ ] Fox 确认是否公开 GitHub 仓库；公开前再检查 `.env`、日志和截图不含 key。
- [ ] Fox 确认是否部署在线演示；只用免费额度，不绑定付费方案，并评估 API 配额消耗。
- [ ] 录制正式演示视频（建议 3 分钟内），使用下方字幕稿，隐藏 key、环境变量和无关标签页。
- [ ] 提交前用真实数据再跑一次单币与双币对比，复核截图、评分和 source trail。
- [ ] Fox 确认 Superteam Earn 表单字段、仓库链接、演示链接和视频链接无误。
- [ ] Fox 明确确认后才正式提交；截止前预留复核时间，不卡点提交。

## 六、演示视频脚本与字幕稿（约 3 分钟）

| 时间 | 画面 | 字幕/口播 |
|---|---|---|
| 0:00–0:15 | 入口页 | Solana 长尾代币信息分散，单个指标很容易误读。Long Tail 把 CoinGecko onchain 数据整理成一份可解释的尽调报告。 |
| 0:15–0:40 | 输入 Wrapped SOL mint 并运行 | 输入 Solana mint 地址后，系统调用 CoinGecko 的代币、池、持有人和 OHLCV 数据；每个指标都能追溯来源。 |
| 0:40–1:10 | 评分与五维拆解 | 评分拆成流动性、集中度、权限与可卖性、市场质量和数据完整度。每条风险都给出证据、扣分和下一步核查。 |
| 1:10–1:35 | 持仓集中度区域 | 原始前十占比可能被 LP 钱包放大，所以报告同时展示标签钱包解释占比和有效未标注占比，避免误判。 |
| 1:35–2:05 | Wrapped SOL 与 USD Coin 对比 | 也可以用同一套规则比较 2–4 个代币，并导出 CSV 或 JSON，方便继续复核。 |
| 2:05–2:30 | 本地历史/风险变化 | 再次运行同一 mint 时，浏览器本地快照会提示评分、储备、集中度和风险标记的变化；这不是后台监控。 |
| 2:30–2:50 | 导出与 source trail | 报告可导出 Markdown、JSON 或打印为 PDF，底部保留完整 CoinGecko source trail。 |
| 2:50–3:00 | 结尾页/报告底部 | Long Tail 只做研究，不交易、不连钱包、不动资金；评分是尽调提示，不是投资建议。 |

录制要求：使用真实返回数据；若 OHLCV 历史较短，口播明确说明；不要展示 `.env`、key、密码或无关页面；结尾保留 CoinGecko attribution。

## 七、提交表单填写建议

- **标题**：Long Tail — Solana Token Due-Diligence Agent powered by CoinGecko
- **简介**：使用上方英文版项目介绍。
- **CoinGecko 使用**：四个 onchain 接口分别驱动价格/池、代币信息与权限、前十持有人、日线 OHLCV；报告展示 source trail。
- **Solana 使用**：输入 Solana mint，所有请求限定 Solana 网络，数据来自 Solana DEX 池与链上活动。
- **演示视频**：正式录制后填链接；无声预览不替代正式视频。
- **仓库/演示链接**：待 Fox 确认公开与部署后再填，不提前公开。
- **限制**：保留上方限制说明，避免把评分包装成安全保证。

## 八、还缺 Fox 确认

1. 是否公开 GitHub 仓库。
2. 是否部署在线演示，以及使用哪个免费平台。
3. 是否按本脚本录制正式演示视频，或由谁录制/配音。
4. Superteam Earn 正式提交前，是否确认表单内容与链接无误并授权提交。
