import type { User, Team, SystemConfig } from "@/types";

export interface InviteInfo {
  teamId: string;
  teamName: string;
  captainName: string;
}

export interface DataSource {
  getUserByBuilderId(builderId: string): Promise<User | null>;
  getTeamByTeamId(teamId: string): Promise<Team | null>;
  getAllTeams(): Promise<Team[]>;
  getSystemStatus(): Promise<SystemConfig>;
  getInvitesForUser(builderId: string): Promise<InviteInfo[]>;

  createTeam(team: Team): Promise<void>;
  updateUserTeamId(builderId: string, teamId: string | null): Promise<void>;
  updateUserAbnormalMark(builderId: string, mark: string | null): Promise<void>;
  addTeamMember(teamId: string, builderId: string): Promise<void>;
  addPendingInvite(teamId: string, builderId: string): Promise<void>;
  removePendingInvite(teamId: string, builderId: string): Promise<void>;
  removePendingInviteFromAllTeamsExcept(builderId: string, excludeTeamId: string): Promise<void>;
  updateTeamName(teamId: string, name: string): Promise<void>;
  updateTeamSlogan(teamId: string, slogan: string): Promise<void>;
  updateTeamStatus(teamId: string, status: string): Promise<void>;
}