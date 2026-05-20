import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { restoreMock } from "./helpers";

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    restoreMock();
  });

  afterEach(() => {
    restoreMock();
  });

  it("有效 Builder 号 111 登录成功，返回用户信息并设置 Cookie", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderId: "111" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(body.builderId).toBe("111");
    expect(body.name).toBe("选手甲");
    expect(body.role).toBe("NAVIGATOR");
    expect(body.teamId).toBe("T-001");

    const setCookie = response.headers.getSetCookie();
    const authCookie = setCookie?.find((c: string) => c.startsWith("auth_token=111"));
    expect(authCookie).toBeDefined();
    expect(authCookie).toContain("HttpOnly");
  });

  it("有效 Builder 号 222 登录成功，返回自由人信息", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderId: "222" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(body.builderId).toBe("222");
    expect(body.teamId).toBeNull();
  });

  it("无效 Builder 号返回 401 错误", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderId: "999" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBeDefined();
  });

  it("缺少 builderId 返回 400 错误", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.ok).toBe(false);
  });

  it("Response Body 不包裹在 { ok, data } 结构中（登录例外）", async () => {
    const { POST } = await import("@/app/api/auth/login/route");

    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderId: "333" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(body.ok).toBeUndefined();
    expect(body.builderId).toBe("333");
    expect(body.name).toBe("选手丙");
  });
});
