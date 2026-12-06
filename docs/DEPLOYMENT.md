# 在线演示准备（未部署）

当前状态：本地可运行，尚未公开仓库、尚未部署、尚未提交 Superteam。

## 部署形态

- Node.js 20+，无 npm 依赖。
- 启动命令：`npm start`
- 健康检查：`GET /api/health`
- 必需环境变量：`COINGECKO_API_KEY`（只放在部署平台的服务端环境变量中）。
- 可选环境变量：`PORT`（平台注入时使用）、`COINGECKO_API_BASE`（默认 CoinGecko Pro API）。
- 浏览器只调用本站 `/api/analyze` 与 `/api/compare`，不接触 API key。

## 上线前检查

1. 确认部署服务免费额度与休眠策略，不绑定付费方案。
2. 在平台后台设置 `COINGECKO_API_KEY`，不要写入仓库、截图、日志或前端代码。
3. 部署后先访问 `/api/health`，确认 `configured=true`。
4. 用 Wrapped SOL 跑单币报告，再用 Wrapped SOL + USD Coin 跑双币对比。
5. 检查移动端、报告导出、本地历史与 source trail。
6. 观察 CoinGecko 请求量：单币 4 个接口；对比最多 4 个 mint，即最多 16 个接口请求。

## 风险

- 公开演示会消耗 CoinGecko API 配额；正式公开前应考虑速率限制或访问控制。
- 本地历史只保存在访问者浏览器，不跨设备同步，也不是服务端监控。
- 风险变化提醒只在用户再次运行同一 mint 时生成，不会后台推送。
