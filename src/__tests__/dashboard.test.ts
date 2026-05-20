import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { restoreMock } from "./helpers";

const mockCookieValue = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => {
      const val = mockCookieValue();
      return val ? { name, value: val } : undefined;
    },
  }),
}));

beforeEach(() => {
  restoreMock();
});

describe("GET /api/user/me", () => {
  it("已登录用户（111）返回完整用户信息", async () => {
    mockCookieValue.mockReturnValue("111");
    const { GET } = await import("@/app/api/user/me/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data.builderId).toBe("111");
    expect(body.data.name).toBe("选手甲");
    expect(body.data.phone).toBe("13800138001");
    expect(body.data.role).toBe("NAVIGATOR");
    expect(body.data.teamId).toBe("T-001");
  });

  it("未登录时返回 401", async () => {
    mockCookieValue.mockReturnValue(null);
    const { GET } = await import("@/app/api/user/me/route");

    const response = await GET();
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.ok).toBe(false);
  });

  it("Cookie 优先于前端 Context：每次调用均从 Cookie 解析身份", async () => {
    mockCookieValue.mockReturnValue("222");
    const { GET } = await import("@/app/api/user/me/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data.builderId).toBe("222");
    expect(body.data.name).toBe("选手乙");
    expect(body.data.teamId).toBeNull();
  });
});

describe("GET /api/team/invites/received", () => {
  it("无邀请时返回空数组", async () => {
    mockCookieValue.mockReturnValue("222");
    const { GET } = await import("@/app/api/team/invites/received/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data).toEqual([]);
  });

  it("未登录时返回 401", async () => {
    mockCookieValue.mockReturnValue(null);
    const { GET } = await import("@/app/api/team/invites/received/route");

    const response = await GET();
    expect(response.status).toBe(401);
  });
});

describe("GET /api/system/status", () => {
  it("返回系统状态（marqueeNotice 为空 + endTime）", async () => {
    const { GET } = await import("@/app/api/system/status/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data.marqueeNotice).toBe("");
    expect(body.data.endTime).toBe("2026-05-20T17:00:00+08:00");
  });
});
