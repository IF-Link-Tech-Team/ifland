import { readMockData, writeMockData } from "@/lib/mock";
import type { DataSource, InviteInfo } from "./types";
import type { User, Team, SystemConfig } from "@/types";

const MOCK_DELAY_MS = 200;

function delay(ms: number = MOCK_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class MockDataSource implements DataSource {
  async getUserByBuilderId(builderId: string): Promise<User | null> {
    await delay();
    const data = readMockData();
    return data.users.find((u) => u.builderId === builderId) ?? null;
  }

  async getTeamByTeamId(teamId: string): Promise<Team | null> {
    await delay();
    const data = readMockData();
    return data.teams.find((t) => t.teamId === teamId) ?? null;
  }

  async getAllTeams(): Promise<Team[]> {
    await delay();
    const data = readMockData();
    return data.teams;
  }

  async getSystemStatus(): Promise<SystemConfig> {
    await delay();
    const data = readMockData();
    return data.system;
  }

  async getInvitesForUser(builderId: string): Promise<InviteInfo[]> {
    await delay();
    const data = readMockData();
    return data.teams
      .filter((team) => team.pendingInvites.includes(builderId))
      .map((team) => {
        const captain = data.users.find((u) => u.builderId === team.captainId);
        return {
          teamId: team.teamId,
          teamName: team.name,
          captainName: captain?.name ?? "未知",
        };
      });
  }

  async createTeam(team: Team): Promise<void> {
    await delay();
    const data = readMockData();
    data.teams.push(team);
    writeMockData(data);
  }

  async updateUserTeamId(builderId: string, teamId: string | null): Promise<void> {
    await delay();
    const data = readMockData();
    const user = data.users.find((u) => u.builderId === builderId);
    if (user) {
      user.teamId = teamId;
      writeMockData(data);
    }
  }

  async updateUserAbnormalMark(builderId: string, mark: string | null): Promise<void> {
    await delay();
    const data = readMockData();
    const user = data.users.find((u) => u.builderId === builderId);
    if (user) {
      user.abnormalMark = mark;
      writeMockData(data);
    }
  }

  async addTeamMember(teamId: string, builderId: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team && !team.memberIds.includes(builderId)) {
      team.memberIds.push(builderId);
      writeMockData(data);
    }
  }

  async addPendingInvite(teamId: string, builderId: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team && !team.pendingInvites.includes(builderId)) {
      team.pendingInvites.push(builderId);
      writeMockData(data);
    }
  }

  async removePendingInvite(teamId: string, builderId: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team) {
      team.pendingInvites = team.pendingInvites.filter((id) => id !== builderId);
      writeMockData(data);
    }
  }

  async removePendingInviteFromAllTeamsExcept(builderId: string, excludeTeamId: string): Promise<void> {
    await delay();
    const data = readMockData();
    for (const team of data.teams) {
      if (team.teamId === excludeTeamId) continue;
      team.pendingInvites = team.pendingInvites.filter((id) => id !== builderId);
    }
    writeMockData(data);
  }

  async updateTeamName(teamId: string, name: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team) {
      team.name = name;
      writeMockData(data);
    }
  }

  async updateTeamSlogan(teamId: string, slogan: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team) {
      team.slogan = slogan;
      writeMockData(data);
    }
  }

  async updateTeamStatus(teamId: string, status: string): Promise<void> {
    await delay();
    const data = readMockData();
    const team = data.teams.find((t) => t.teamId === teamId);
    if (team) {
      team.status = status as Team["status"];
      writeMockData(data);
    }
  }
}

export { MockDataSource };