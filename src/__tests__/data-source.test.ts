import { describe, it, expect, vi, beforeEach } from "vitest";
import { FeishuClient, type FeishuField, type FeishuRecord } from "@/lib/feishu-client";
import { FeishuDataSource } from "@/lib/data-source/feishu";
import { MockDataSource } from "@/lib/data-source/mock";
import { restoreMock } from "./helpers";
import type { DataSource } from "@/lib/data-source/types";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("FeishuClient - tenant_access_token 获取与缓存", () => {
  const mockTokenResponse = {
    code: 0,
    tenant_access_token: "mock_token_123",
    expire: 7200,
  };

  it("应成功获取 tenant_access_token", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(mockTokenResponse));

    const client = new FeishuClient("test_app_id", "test_app_secret");
    const token = await client.getTenantAccessToken();

    expect(token).toBe("mock_token_123");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const callArgs = fetchSpy.mock.calls[0];
    const requestInit = callArgs[1] as RequestInit;
    const body = JSON.parse(requestInit.body as string);
    expect(body.app_id).toBe("test_app_id");
    expect(body.app_secret).toBe("test_app_secret");

    fetchSpy.mockRestore();
  });

  it("应缓存 token 并避免重复请求", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(mockTokenResponse));

    const client = new FeishuClient("test_app_id", "test_app_secret");
    const token1 = await client.getTenantAccessToken();
    const token2 = await client.getTenantAccessToken();

    expect(token1).toBe(token2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fetchSpy.mockRestore();
  });

  it("token 失效后应重新获取", async () => {
    const shortExpireResponse = {
      code: 0,
      tenant_access_token: "short_token",
      expire: 1,
    };
    const normalResponse = {
      code: 0,
      tenant_access_token: "refreshed_token",
      expire: 7200,
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(shortExpireResponse))
      .mockResolvedValueOnce(jsonResponse(normalResponse));

    const client = new FeishuClient("test_app_id", "test_app_secret");
    const token1 = await client.getTenantAccessToken();

    await new Promise((r) => setTimeout(r, 1100));

    const token2 = await client.getTenantAccessToken();

    expect(token1).toBe("short_token");
    expect(token2).toBe("refreshed_token");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    fetchSpy.mockRestore();
  });

  it("获取 token 失败时应抛出错误", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({ code: 999, msg: "invalid app_id" })
    );

    const client = new FeishuClient("bad_id", "bad_secret");
    await expect(client.getTenantAccessToken()).rejects.toThrow("获取飞书 tenant_access_token 失败");

    fetchSpy.mockRestore();
  });
});

describe("FeishuClient - 字段列表与缓存", () => {
  const mockFields: FeishuField[] = [
    { field_id: "fld001", field_name: "Builder号", type: 2 },
    { field_id: "fld002", field_name: "姓名", type: 1 },
    { field_id: "fld003", field_name: "角色", type: 3 },
  ];

  it("应成功获取字段列表并缓存", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ code: 0, tenant_access_token: "t", expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { items: mockFields, has_more: false } }));

    const client = new FeishuClient("app_id", "secret");
    const fields1 = await client.listFields("app_token", "table_id");
    const fields2 = await client.listFields("app_token", "table_id");

    expect(fields1).toEqual(mockFields);
    expect(fields2).toEqual(mockFields);

    const fieldCalls = fetchSpy.mock.calls.filter((c) => (c[0] as string).includes("/fields"));
    expect(fieldCalls.length).toBe(1);

    fetchSpy.mockRestore();
  });
});

describe("FeishuClient - 记录搜索", () => {
  it("应成功搜索到记录", async () => {
    const mockRecord: FeishuRecord = {
      record_id: "rec001",
      fields: { "Builder号": 111, "姓名": [{ type: "text", text: "选手甲" }] },
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ code: 0, tenant_access_token: "t", expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { items: [mockRecord] } }));

    const client = new FeishuClient("app_id", "secret");
    const record = await client.searchRecords("app_token", "table_id", "Builder号", "111");

    expect(record).not.toBeNull();
    expect(record!.record_id).toBe("rec001");

    fetchSpy.mockRestore();
  });

  it("搜索不到记录时返回 null", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ code: 0, tenant_access_token: "t", expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { items: [] } }));

    const client = new FeishuClient("app_id", "secret");
    const record = await client.searchRecords("app_token", "table_id", "Builder号", "999");

    expect(record).toBeNull();

    fetchSpy.mockRestore();
  });
});

describe("MockDataSource - CRUD 操作", () => {
  beforeEach(() => {
    restoreMock();
  });

  it("应通过 builderId 查询用户", async () => {
    const ds: DataSource = new MockDataSource();
    const user = await ds.getUserByBuilderId("111");
    expect(user).not.toBeNull();
    expect(user!.builderId).toBe("111");
    expect(user!.name).toBe("选手甲");
    expect(user!.teamId).toBe("T-001");
  });

  it("查询不存在用户返回 null", async () => {
    const ds: DataSource = new MockDataSource();
    const user = await ds.getUserByBuilderId("999");
    expect(user).toBeNull();
  });

  it("应通过 teamId 查询团队", async () => {
    const ds: DataSource = new MockDataSource();
    const team = await ds.getTeamByTeamId("T-001");
    expect(team).not.toBeNull();
    expect(team!.teamId).toBe("T-001");
    expect(team!.captainId).toBe("111");
  });

  it("应获取所有团队", async () => {
    const ds: DataSource = new MockDataSource();
    const teams = await ds.getAllTeams();
    expect(teams.length).toBe(2);
  });

  it("应获取系统状态", async () => {
    const ds: DataSource = new MockDataSource();
    const status = await ds.getSystemStatus();
    expect(status.endTime).toBe("2026-05-20T17:00:00+08:00");
  });

  it("应获取用户收到的邀请", async () => {
    restoreMock();
    const ds: DataSource = new MockDataSource();

    await ds.addPendingInvite("T-001", "222");
    const invites = await ds.getInvitesForUser("222");
    expect(invites.length).toBe(1);
    expect(invites[0].teamId).toBe("T-001");
    expect(invites[0].captainName).toBe("选手甲");
  });

  it("应创建新团队", async () => {
    const ds: DataSource = new MockDataSource();
    const newTeam = {
      teamId: "T-003",
      name: "新建队伍",
      slogan: "",
      captainId: "333",
      memberIds: ["333"],
      pendingInvites: [],
      status: "头脑风暴中" as const,
      abnormalMark: null,
    };
    await ds.createTeam(newTeam);
    const team = await ds.getTeamByTeamId("T-003");
    expect(team).not.toBeNull();
    expect(team!.captainId).toBe("333");
  });

  it("应更新用户的 teamId", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateUserTeamId("222", "T-001");
    const user = await ds.getUserByBuilderId("222");
    expect(user!.teamId).toBe("T-001");
  });

  it("应清空用户的 teamId", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateUserTeamId("111", null);
    const user = await ds.getUserByBuilderId("111");
    expect(user!.teamId).toBeNull();
  });

  it("应添加团队成员", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.addTeamMember("T-001", "222");
    const team = await ds.getTeamByTeamId("T-001");
    expect(team!.memberIds).toContain("222");
  });

  it("应添加和移除 pending invite", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.addPendingInvite("T-001", "222");
    const team1 = await ds.getTeamByTeamId("T-001");
    expect(team1!.pendingInvites).toContain("222");

    await ds.removePendingInvite("T-001", "222");
    const team2 = await ds.getTeamByTeamId("T-001");
    expect(team2!.pendingInvites).not.toContain("222");
  });

  it("排他清理应从所有其他队伍移除 pending invite", async () => {
    restoreMock();
    const ds: DataSource = new MockDataSource();

    await ds.addPendingInvite("T-001", "333");
    await ds.addPendingInvite("T-002", "333");

    const team1Before = await ds.getTeamByTeamId("T-001");
    const team2Before = await ds.getTeamByTeamId("T-002");
    expect(team1Before!.pendingInvites).toContain("333");
    expect(team2Before!.pendingInvites).toContain("333");

    await ds.removePendingInviteFromAllTeamsExcept("333", "T-001");

    const team1After = await ds.getTeamByTeamId("T-001");
    const team2After = await ds.getTeamByTeamId("T-002");
    expect(team1After!.pendingInvites).toContain("333");
    expect(team2After!.pendingInvites).not.toContain("333");
  });

  it("应更新队名", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateTeamName("T-001", "新队名");
    const team = await ds.getTeamByTeamId("T-001");
    expect(team!.name).toBe("新队名");
  });

  it("应更新宣言", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateTeamSlogan("T-001", "新宣言");
    const team = await ds.getTeamByTeamId("T-001");
    expect(team!.slogan).toBe("新宣言");
  });

  it("应更新队伍状态", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateTeamStatus("T-001", "开发中");
    const team = await ds.getTeamByTeamId("T-001");
    expect(team!.status).toBe("开发中");
  });

  it("应设置异常标记", async () => {
    const ds: DataSource = new MockDataSource();
    await ds.updateUserAbnormalMark("222", "已申请离队（等待管理员处理）");
    const user = await ds.getUserByBuilderId("222");
    expect(user!.abnormalMark).toBe("已申请离队（等待管理员处理）");
  });
});

describe("FeishuDataSource - 真实飞书字段形状解析", () => {
  function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  function createUrlMock(
    userRecords: FeishuRecord[],
    teamRecords: FeishuRecord[],
    searchResults?: Record<string, FeishuRecord | null>
  ) {
    return vi.spyOn(globalThis, "fetch").mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes("/auth/v3/tenant_access_token")) {
        return Promise.resolve(jsonResponse({ code: 0, tenant_access_token: "t", expire: 7200 }));
      }
      if (url.includes("/tables/tbl_users/records/search")) {
        if (searchResults) {
          for (const [, record] of Object.entries(searchResults)) {
            if (record && url.includes("tbl_users")) {
              return Promise.resolve(jsonResponse({ code: 0, data: { items: [record] } }));
            }
          }
        }
        return Promise.resolve(jsonResponse({ code: 0, data: { items: [] } }));
      }
      if (url.includes("/tables/tbl_teams/records/search")) {
        if (searchResults) {
          for (const [key, record] of Object.entries(searchResults)) {
            if (key.startsWith("team:") && record && url.includes("tbl_teams")) {
              return Promise.resolve(jsonResponse({ code: 0, data: { items: [record] } }));
            }
          }
        }
        return Promise.resolve(jsonResponse({ code: 0, data: { items: [] } }));
      }
      if (url.includes("/tables/tbl_users/records") && !url.includes("/search")) {
        return Promise.resolve(jsonResponse({ code: 0, data: { items: userRecords, has_more: false } }));
      }
      if (url.includes("/tables/tbl_teams/records") && !url.includes("/search")) {
        return Promise.resolve(jsonResponse({ code: 0, data: { items: teamRecords, has_more: false } }));
      }
      if (url.includes("/tables/tbl_system/records")) {
        return Promise.resolve(jsonResponse({ code: 0, data: { items: [], has_more: false } }));
      }
      return Promise.resolve(jsonResponse({ code: 0, data: {} }));
    });
  }

  function createMockClient(): FeishuClient {
    return new FeishuClient("mock_app_id", "mock_app_secret");
  }

  it("富文本 Builder号 解析为纯字符串 builderId", async () => {
    const userRecord: FeishuRecord = {
      record_id: "rec_user_111",
      fields: {
        "Builder号": [{ type: "text", text: "111" }],
        "姓名": [{ type: "text", text: "选手甲" }],
        "电话": [{ type: "text", text: "13800138001" }],
        "邮箱": [{ type: "text", text: "jia@example.com" }],
        "头像": "",
        "角色": { text: "NAVIGATOR" },
        "自我介绍": [{ type: "text", text: "热爱 AI" }],
        "所属团队": [{ record_id: "rec_team_001" }],
        "异常标记": false,
      },
    };

    const teamRecord: FeishuRecord = {
      record_id: "rec_team_001",
      fields: {
        "团队ID": [{ type: "text", text: "001" }],
        "队名": [{ type: "text", text: "CyberPioneers" }],
        "一句话宣言": [{ type: "text", text: "用代码改变世界" }],
        "队长": [{ record_id: "rec_user_111" }],
        "成员": [{ record_id: "rec_user_111" }],
        "当前人数": 1,
        "受邀名单": "",
        "队伍状态": { text: "头脑风暴中" },
      },
    };

    const fetchSpy = createUrlMock([userRecord], [teamRecord], { "user:111": userRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const user = await ds.getUserByBuilderId("111");

    expect(user).not.toBeNull();
    expect(user!.builderId).toBe("111");
    expect(user!.name).toBe("选手甲");
    expect(user!.teamId).toBe("T-001");

    fetchSpy.mockRestore();
  });

  it("数字团队ID 格式化为 T-1", async () => {
    const teamRecord: FeishuRecord = {
      record_id: "rec_team_001",
      fields: {
        "团队ID": 1,
        "队名": [{ type: "text", text: "CyberPioneers" }],
        "一句话宣言": [{ type: "text", text: "宣言" }],
        "队长": [{ record_id: "rec_user_111" }],
        "成员": [{ record_id: "rec_user_111" }],
        "当前人数": 1,
        "受邀名单": "",
        "队伍状态": { text: "头脑风暴中" },
      },
    };

    const userRecord: FeishuRecord = {
      record_id: "rec_user_111",
      fields: {
        "Builder号": [{ type: "text", text: "111" }],
        "姓名": [{ type: "text", text: "选手甲" }],
      },
    };

    const fetchSpy = createUrlMock([userRecord], [teamRecord], { "team:T-1": teamRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const team = await ds.getTeamByTeamId("T-1");

    expect(team).not.toBeNull();
    expect(team!.teamId).toBe("T-1");
    expect(team!.captainId).toBe("111");
    expect(team!.memberIds).toContain("111");

    fetchSpy.mockRestore();
  });

  it("关联字段 [{ record_id }] 解析出 builderId", async () => {
    const userRecord: FeishuRecord = {
      record_id: "rec_user_444",
      fields: {
        "Builder号": [{ type: "text", text: "444" }],
        "姓名": [{ type: "text", text: "选手丁" }],
      },
    };

    const teamRecord: FeishuRecord = {
      record_id: "rec_team_002",
      fields: {
        "团队ID": [{ type: "text", text: "002" }],
        "队名": [{ type: "text", text: "HardwareHeroes" }],
        "一句话宣言": [{ type: "text", text: "从焊盘到星辰" }],
        "队长": [{ record_id: "rec_user_444" }],
        "成员": [{ record_id: "rec_user_444" }],
        "当前人数": 1,
        "受邀名单": "",
        "队伍状态": { text: "头脑风暴中" },
      },
    };

    const fetchSpy = createUrlMock([userRecord], [teamRecord], { "team:T-002": teamRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const team = await ds.getTeamByTeamId("T-002");

    expect(team!.captainId).toBe("444");
    expect(team!.memberIds).toContain("444");

    fetchSpy.mockRestore();
  });

  it("纯字符串 Builder号 不产生 [object Object]", async () => {
    const userRecord: FeishuRecord = {
      record_id: "rec_user_111",
      fields: {
        "Builder号": "111",
        "姓名": "选手甲",
        "电话": "",
        "邮箱": "",
        "头像": "",
        "角色": "NAVIGATOR",
        "自我介绍": "",
        "所属团队": [],
        "异常标记": false,
      },
    };

    const fetchSpy = createUrlMock([userRecord], [], { "user:111": userRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const user = await ds.getUserByBuilderId("111");

    expect(user!.builderId).toBe("111");
    expect(user!.builderId).not.toBe("[object Object]");

    fetchSpy.mockRestore();
  });

  it("pendingInvites 富文本格式解析", async () => {
    const userRecord: FeishuRecord = {
      record_id: "rec_user_111",
      fields: {
        "Builder号": [{ type: "text", text: "111" }],
        "姓名": [{ type: "text", text: "选手甲" }],
      },
    };

    const teamRecord: FeishuRecord = {
      record_id: "rec_team_001",
      fields: {
        "团队ID": [{ type: "text", text: "001" }],
        "队名": [{ type: "text", text: "TestTeam" }],
        "一句话宣言": "",
        "队长": [{ record_id: "rec_user_111" }],
        "成员": [{ record_id: "rec_user_111" }],
        "当前人数": 1,
        "受邀名单": [{ type: "text", text: "222,333" }],
        "队伍状态": { text: "头脑风暴中" },
      },
    };

    const fetchSpy = createUrlMock([userRecord], [teamRecord], { "team:T-001": teamRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const team = await ds.getTeamByTeamId("T-001");

    expect(team!.pendingInvites).toContain("222");
    expect(team!.pendingInvites).toContain("333");

    fetchSpy.mockRestore();
  });

  it("关联字段为字符串数组也能解析 record_id", async () => {
    const teamRecord: FeishuRecord = {
      record_id: "rec_team_001",
      fields: {
        "团队ID": [{ type: "text", text: "001" }],
        "队名": [{ type: "text", text: "TestTeam" }],
        "一句话宣言": "",
        "队长": ["rec_user_111"],
        "成员": ["rec_user_111", "rec_user_222"],
        "当前人数": 2,
        "受邀名单": "",
        "队伍状态": { text: "头脑风暴中" },
      },
    };

    const userRecords: FeishuRecord[] = [
      {
        record_id: "rec_user_111",
        fields: { "Builder号": "111", "姓名": "选手甲" },
      },
      {
        record_id: "rec_user_222",
        fields: { "Builder号": "222", "姓名": "选手乙" },
      },
    ];

    const fetchSpy = createUrlMock(userRecords, [teamRecord], { "team:T-001": teamRecord });

    const client = createMockClient();
    const ds = new FeishuDataSource(client, "app_token", "tbl_users", "tbl_teams", "tbl_system");
    const team = await ds.getTeamByTeamId("T-001");

    expect(team!.captainId).toBe("111");
    expect(team!.memberIds).toContain("111");
    expect(team!.memberIds).toContain("222");

    fetchSpy.mockRestore();
  });
});