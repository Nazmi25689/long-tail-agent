import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";

// Use guaranteed stub configuration before importing the server.
process.env.COINGECKO_API_KEY = "test-only";
process.env.COINGECKO_API_BASE = "https://coingecko.invalid/api/v3";
const { server } = await import("../server.mjs");

const MINT = "So11111111111111111111111111111111111111112";
const valid = (attributes = {}) => Response.json({ data: { attributes } });
const nonJson = () => new Response("<html>unavailable</html>");
const unexpectedJson = () => Response.json({ status: { error_message: "unavailable" } });

test("the analysis API does not count malformed upstream responses as usable data", async (t) => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => err ? reject(err) : resolve());
    server.closeIdleConnections();
  }));
  const request = globalThis.fetch;
  const endpoint = `http://127.0.0.1:${server.address().port}/api/analyze`;

  const checks = [
    {
      name: "valid token data can still produce a report without optional history",
      token: () => valid({ name: "Wrapped SOL", symbol: "SOL", price_usd: "10" }),
      info: () => valid({}),
      status: 200,
    },
    {
      name: "malformed token and info cannot produce an empty scored report",
      token: nonJson, info: unexpectedJson, status: 502,
    },
  ];
  for (const entry of checks) {
    await t.test(entry.name, async (subtest) => {
      subtest.mock.method(globalThis, "fetch", async (input, init) => {
        if (init?.method === "POST") return Response.json({ error: { message: "Stub RPC unavailable" } });
        const { hostname, pathname } = new URL(input);
        assert.equal(hostname, "coingecko.invalid");
        if (pathname.endsWith("/ohlcv/day")) return nonJson();
        if (pathname.endsWith("/top_holders")) return valid({ holders: [] });
        if (pathname.endsWith("/info")) return entry.info();
        return entry.token();
      });
      const response = await request(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: MINT }),
      });
      const payload = await response.json();
      assert.equal(response.status, entry.status);
      const sources = Object.fromEntries(payload.sources.map((source) => [source.name, source.status]));
      assert.equal(sources.ohlcv, "error");
      if (entry.status === 200) {
        assert.equal(payload.summary.priceUsd, 10);
        assert.equal(sources.token, "ok");
      } else {
        assert.equal(sources.token, "error");
        assert.equal(sources.info, "error");
        assert.equal(payload.reviewScore, undefined);
      }
    });
  }
});
