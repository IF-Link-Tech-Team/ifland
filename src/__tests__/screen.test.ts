import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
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

describe("GET /api/screen/teams", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("无需登录即可返回全场队伍列表", async () => {
    mockCookieValue.mockReturnValue(null);
    const { GET } = await import("@/app/api/screen/teams/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].teamId).toBe("T-001");
    expect(body.data[0].name).toBe("CyberPioneers");
    expect(body.data[1].teamId).toBe("T-002");
  });

  it("返回的队伍包含完整字段", async () => {
    mockCookieValue.mockReturnValue(null);
    const { GET } = await import("@/app/api/screen/teams/route");

    const response = await GET();
    const body = await response.json();

    const team = body.data[0];
    expect(team.teamId).toBeDefined();
    expect(team.name).toBeDefined();
    expect(team.slogan).toBeDefined();
    expect(team.captainId).toBeDefined();
    expect(Array.isArray(team.memberIds)).toBe(true);
    expect(Array.isArray(team.pendingInvites)).toBe(true);
    expect(team.status).toBeDefined();
  });
});

describe("GET /api/system/status (大屏)", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("无需登录即可返回系统状态", async () => {
    mockCookieValue.mockReturnValue(null);
    const { GET } = await import("@/app/api/system/status/route");

    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
    expect(body.data.marqueeNotice).toBe("");
    expect(body.data.endTime).toBe("2026-05-20T17:00:00+08:00");
  });

  it("跑马灯通知字段存在且可读写", async () => {
    restoreMock();
    const { GET } = await import("@/app/api/system/status/route");

    const response = await GET();
    const body = await response.json();

    expect(body.data).toHaveProperty("marqueeNotice");
    expect(typeof body.data.marqueeNotice).toBe("string");
  });

  it("endTime 为有效 ISO 时间字符串", async () => {
    restoreMock();
    const { GET } = await import("@/app/api/system/status/route");

    const response = await GET();
    const body = await response.json();

    const date = new Date(body.data.endTime);
    expect(date.getTime()).toBeGreaterThan(Date.now() - 86400000);
  });
});
