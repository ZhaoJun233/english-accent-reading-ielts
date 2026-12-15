import { describe, expect, test } from "bun:test";
import worker from "./worker";

const request = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`https://echo.test${path}`, init), {
  KV: { get: async () => null, put: async () => {} },
  ASSETS: { fetch: async () => new Response("asset", { status: 200 }) },
});

describe("auth prerequisites", () => {
  test("returns a Chinese 503 when D1 is not bound", async () => {
    const response = await request("/api/auth/me");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "账号服务暂不可用，请先配置 D1 数据库。" });
  });
});
