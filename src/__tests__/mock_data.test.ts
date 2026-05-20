import { describe, it, expect } from "vitest";
import mockData from "@/mocks/mock_data.json";
import type { MockData } from "@/types";

const data = mockData as MockData;

describe("mock_data.json 数据结构验证", () => {
  it("users 数组应包含 4 个测试用户", () => {
    expect(data.users).toHaveLength(4);
  });

  it("teams 数组应包含 2 个测试队伍", () => {
    expect(data.teams).toHaveLength(2);
  });

  it("system 配置应包含 endTime", () => {
    expect(data.system.endTime).toBeDefined();
    expect(typeof data.system.endTime).toBe("string");
  });

  it("111 是 T-001 的队长", () => {
    const user111 = data.users.find((u) => u.builderId === "111");
    expect(user111).toBeDefined();
    expect(user111!.teamId).toBe("T-001");

    const team001 = data.teams.find((t) => t.teamId === "T-001");
    expect(team001).toBeDefined();
    expect(team001!.captainId).toBe("111");
  });

  it("222 和 333 是自由人", () => {
    const user222 = data.users.find((u) => u.builderId === "222");
    const user333 = data.users.find((u) => u.builderId === "333");
    expect(user222!.teamId).toBeNull();
    expect(user333!.teamId).toBeNull();
  });

  it("444 是 T-002 的队长", () => {
    const user444 = data.users.find((u) => u.builderId === "444");
    expect(user444!.teamId).toBe("T-002");

    const team002 = data.teams.find((t) => t.teamId === "T-002");
    expect(team002!.captainId).toBe("444");
  });

  it("数据结构严禁深层嵌套", () => {
    for (const user of data.users) {
      expect(user.teamId === null || typeof user.teamId === "string").toBe(true);
      expect(typeof user.builderId).toBe("string");
      expect(typeof user.name).toBe("string");
    }
    for (const team of data.teams) {
      expect(Array.isArray(team.memberIds)).toBe(true);
      expect(Array.isArray(team.pendingInvites)).toBe(true);
    }
  });
});
