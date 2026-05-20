import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest";
import fs from "fs";
import { readMockData } from "@/lib/mock";
import { MOCK_DATA_PATH, restoreMock } from "./helpers";

const mockCookieValue = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => {
      const val = mockCookieValue();
      return val ? { name, value: val } : undefined;
    },
  }),
}));

function postJson(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function putJson(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/team/invite", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("自由人 222 邀请 333 → 自动创建新队伍，222 成为队长", async () => {
    mockCookieValue.mockReturnValue("222");
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "333" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(true);
    expect(body.data.teamName).toBe("新建队伍");
    expect(body.data.teamId).toMatch(/^T-00\d$/);
  });

  it("队长 111 邀请自由人 222 → 追加 pendingInvites", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "222" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(true);

    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === "T-001");
    expect(team!.pendingInvites).toContain("222");
  });

  it("目标用户已组队（111）→ 返回错误", async () => {
    mockCookieValue.mockReturnValue("222");
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "111" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("已组队");
  });

  it("锁位校验：pending 满 2 人后第 3 次邀请失败", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/invite/route");

    await POST(postJson("/api/team/invite", { targetBuilderId: "222" }));
    await POST(postJson("/api/team/invite", { targetBuilderId: "333" }));

    const req = postJson("/api/team/invite", { targetBuilderId: "999" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
  });

  it("自由人 333 邀请 222 → 可发起建队", async () => {
    mockCookieValue.mockReturnValue("333");
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "222" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(true);
    expect(body.data.teamName).toBe("新建队伍");
  });

  it("未登录时返回 401", async () => {
    mockCookieValue.mockReturnValue(null);
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "222" });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("不能邀请自己", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/invite/route");

    const req = postJson("/api/team/invite", { targetBuilderId: "111" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toBe("不能邀请自己");
  });

  it("不能重复邀请同一个 Builder", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/invite/route");

    await POST(postJson("/api/team/invite", { targetBuilderId: "222" }));

    const req = postJson("/api/team/invite", { targetBuilderId: "222" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("已向该选手");
  });

  it("writeMockData 写入磁盘可观测", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/invite/route");

    await POST(postJson("/api/team/invite", { targetBuilderId: "222" }));

    const diskRaw = fs.readFileSync(MOCK_DATA_PATH, "utf-8");
    const diskData = JSON.parse(diskRaw);
    const team = diskData.teams.find((t: { teamId: string }) => t.teamId === "T-001");
    expect(team.pendingInvites).toContain("222");
  });
});

describe("POST /api/team/invite/accept — 排他清理", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("222 接受 T-001 邀请 → 入队 + 从 T-002 pendingInvites 排他移除", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST: invitePost } = await import("@/app/api/team/invite/route");
    await invitePost(postJson("/api/team/invite", { targetBuilderId: "222" }));

    mockCookieValue.mockReturnValue("444");
    const { POST: invitePost2 } = await import("@/app/api/team/invite/route");
    await invitePost2(postJson("/api/team/invite", { targetBuilderId: "222" }));

    mockCookieValue.mockReturnValue("222");
    const { POST: acceptPost } = await import("@/app/api/team/invite/accept/route");
    const req = postJson("/api/team/invite/accept", { teamId: "T-001" });
    const res = await acceptPost(req);
    const body = await res.json();

    expect(body.ok).toBe(true);

    const data = readMockData();
    const user222 = data.users.find((u) => u.builderId === "222");
    expect(user222!.teamId).toBe("T-001");

    const team001 = data.teams.find((t) => t.teamId === "T-001");
    expect(team001!.memberIds).toContain("222");
    expect(team001!.pendingInvites).not.toContain("222");

    const team002 = data.teams.find((t) => t.teamId === "T-002");
    expect(team002!.pendingInvites).not.toContain("222");
  });

  it("不在邀请列表中时返回错误", async () => {
    mockCookieValue.mockReturnValue("333");
    const { POST } = await import("@/app/api/team/invite/accept/route");

    const req = postJson("/api/team/invite/accept", { teamId: "T-001" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("不在");
  });

  it("已组队用户不能接受其他邀请", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST: invitePost } = await import("@/app/api/team/invite/route");
    await invitePost(postJson("/api/team/invite", { targetBuilderId: "222" }));

    mockCookieValue.mockReturnValue("222");
    const { POST: acceptPost } = await import("@/app/api/team/invite/accept/route");
    await acceptPost(postJson("/api/team/invite/accept", { teamId: "T-001" }));

    const req = postJson("/api/team/invite/accept", { teamId: "T-002" });
    const res = await acceptPost(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("已加入队伍");
  });
});

describe("POST /api/team/invite/reject", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("222 拒绝邀请后，pendingInvites 移除", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST: invitePost } = await import("@/app/api/team/invite/route");
    await invitePost(postJson("/api/team/invite", { targetBuilderId: "222" }));

    mockCookieValue.mockReturnValue("222");
    const { POST: rejectPost } = await import("@/app/api/team/invite/reject/route");
    const req = postJson("/api/team/invite/reject", { teamId: "T-001" });
    const res = await rejectPost(req);
    const body = await res.json();

    expect(body.ok).toBe(true);

    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === "T-001");
    expect(team!.pendingInvites).not.toContain("222");
  });
});

describe("PUT /api/team/name — 队长权限", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("队长 111 修改队名成功", async () => {
    mockCookieValue.mockReturnValue("111");
    const { PUT } = await import("@/app/api/team/name/route");

    const req = putJson("/api/team/name", { teamId: "T-001", name: "新队名" });
    const res = await PUT(req);
    const body = await res.json();

    expect(body.ok).toBe(true);
    const data = readMockData();
    expect(data.teams.find((t) => t.teamId === "T-001")!.name).toBe("新队名");
  });

  it("非队长 222 无法修改 T-001 队名", async () => {
    mockCookieValue.mockReturnValue("222");
    const { PUT } = await import("@/app/api/team/name/route");

    const req = putJson("/api/team/name", { teamId: "T-001", name: "恶意改名" });
    const res = await PUT(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("仅队长");
  });
});

describe("PUT /api/team/status", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("队长 111 切换状态到 开发中", async () => {
    mockCookieValue.mockReturnValue("111");
    const { PUT } = await import("@/app/api/team/status/route");

    const req = putJson("/api/team/status", { teamId: "T-001", status: "开发中" });
    const res = await PUT(req);
    const body = await res.json();

    expect(body.ok).toBe(true);
    const data = readMockData();
    expect(data.teams.find((t) => t.teamId === "T-001")!.status).toBe("开发中");
  });

  it("无效状态值返回错误", async () => {
    mockCookieValue.mockReturnValue("111");
    const { PUT } = await import("@/app/api/team/status/route");

    const req = putJson("/api/team/status", { teamId: "T-001", status: "乱写" });
    const res = await PUT(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
  });
});

describe("POST /api/team/leave-request", () => {
  beforeEach(() => restoreMock());
  afterEach(() => restoreMock());

  it("222 入队后申请离队 → 打异常标记", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST: invitePost } = await import("@/app/api/team/invite/route");
    await invitePost(postJson("/api/team/invite", { targetBuilderId: "222" }));

    mockCookieValue.mockReturnValue("222");
    const { POST: acceptPost } = await import("@/app/api/team/invite/accept/route");
    await acceptPost(postJson("/api/team/invite/accept", { teamId: "T-001" }));

    const { POST: leavePost } = await import("@/app/api/team/leave-request/route");
    const req = new Request("http://localhost/api/team/leave-request", { method: "POST" });
    const res = await leavePost(req);
    const body = await res.json();

    expect(body.ok).toBe(true);

    const data = readMockData();
    const user222 = data.users.find((u) => u.builderId === "222");
    expect(user222!.abnormalMark).toContain("已申请离队");
  });

  it("队长 111 不能申请离队", async () => {
    mockCookieValue.mockReturnValue("111");
    const { POST } = await import("@/app/api/team/leave-request/route");

    const req = new Request("http://localhost/api/team/leave-request", { method: "POST" });
    const res = await POST(req);
    const body = await res.json();

    expect(body.ok).toBe(false);
    expect(body.error).toContain("队长");
  });
});

afterAll(() => restoreMock());
