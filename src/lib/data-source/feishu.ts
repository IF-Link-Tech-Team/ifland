import { FeishuClient, type FeishuRecord } from "@/lib/feishu-client";
import type { User, Team, SystemConfig } from "@/types";
import type { DataSource, InviteInfo } from "./types";

const FIELD_BUILDER_ID = "Builder\u53f7";
const FIELD_NAME = "\u59d3\u540d";
const FIELD_PHONE = "\u7535\u8bdd";
const FIELD_EMAIL = "\u90ae\u7bb1";
const FIELD_AVATAR = "\u5934\u50cf";
const FIELD_ROLE = "\u89d2\u8272";
const FIELD_BIO = "\u81ea\u6211\u4ecb\u7ecd";
const FIELD_TEAM_REF = "\u6240\u5c5e\u56e2\u961f";
const FIELD_ABNORMAL = "\u5f02\u5e38\u6807\u8bb0";

const FIELD_TEAM_ID = "\u56e2\u961fID";
const FIELD_TEAM_NAME = "\u961f\u540d";
const FIELD_TEAM_SLOGAN = "\u4e00\u53e5\u8bdd\u5ba3\u8a00";
const FIELD_TEAM_CAPTAIN = "\u961f\u957f";
const FIELD_TEAM_MEMBERS = "\u6210\u5458";
const FIELD_TEAM_MEMBER_COUNT = "\u5f53\u524d\u4eba\u6570";
const FIELD_TEAM_PENDING = "\u53d7\u9080\u540d\u5355";
const FIELD_TEAM_STATUS = "\u961f\u4f0d\u72b6\u6001";

const FIELD_SYS_NOTICE = "\u5168\u5c40\u8dd1\u9a6c\u706f\u901a\u77e5";
const FIELD_SYS_END_TIME = "\u6bd4\u8d5b\u7ed3\u675f\u65f6\u95f4";
const FIELD_SYS_DISBAND = "\u5f3a\u5236\u89e3\u6563\u89e6\u53d1";

function parseTextField(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "string") return raw;
  if (typeof raw === "number") return String(raw);

  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "string") return item;
        if (typeof item === "number") return String(item);
        if (!item || typeof item !== "object") return "";

        const obj = item as Record<string, unknown>;
        if (typeof obj.text === "string") return obj.text;
        if (typeof obj.value === "string") return obj.value;
        if (typeof obj.content === "string") return obj.content;
        if (Array.isArray(obj.text_arr)) {
          return obj.text_arr
            .filter((value): value is string => typeof value === "string")
            .join(",");
        }

        return "";
      })
      .join("");
  }

  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.text === "string") return obj.text;
    if (typeof obj.value === "string") return obj.value;
    if (typeof obj.content === "string") return obj.content;
  }

  return "";
}

function parseSelect(raw: unknown): string {
  return parseTextField(raw);
}

function parseCheckbox(raw: unknown): boolean {
  if (raw === true || raw === 1) return true;

  const text = parseTextField(raw).trim().toLowerCase();
  return text === "true" || text === "1" || text === "\u662f" || text === "\u5f02\u5e38\u6807\u8bb0";
}

function parseDate(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") return new Date(raw).toISOString();
  return parseTextField(raw);
}

function parseRelationIds(raw: unknown): string[] {
  if (raw === null || raw === undefined) return [];

  if (Array.isArray(raw)) {
    return raw.flatMap((item) => {
      if (typeof item === "string") return [item];
      if (!item || typeof item !== "object") return [];

      const obj = item as Record<string, unknown>;
      if (typeof obj.record_id === "string") return [obj.record_id];
      if (Array.isArray(obj.record_ids)) {
        return obj.record_ids.filter((value): value is string => typeof value === "string");
      }
      if (Array.isArray(obj.link_record_ids)) {
        return obj.link_record_ids.filter((value): value is string => typeof value === "string");
      }

      return [];
    });
  }

  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.record_id === "string") return [obj.record_id];
    if (Array.isArray(obj.record_ids)) {
      return obj.record_ids.filter((value): value is string => typeof value === "string");
    }
    if (Array.isArray(obj.link_record_ids)) {
      return obj.link_record_ids.filter((value): value is string => typeof value === "string");
    }
  }

  if (typeof raw === "string") return [raw];
  return [];
}

function parseAttachmentUrl(raw: unknown): string {
  if (!Array.isArray(raw) || raw.length === 0) return "";
  const first = raw[0];
  if (!first || typeof first !== "object") return "";

  const file = first as Record<string, unknown>;
  return typeof file.url === "string" ? file.url : "";
}

function formatTeamId(raw: unknown): string {
  const text = parseTextField(raw).trim();
  if (!text) return "";
  if (text.startsWith("T-")) return text;
  if (/^\d+$/.test(text)) return `T-${text.padStart(3, "0")}`;
  return text;
}

function parsePendingInvites(raw: unknown): string[] {
  const text = parseTextField(raw).trim();
  if (!text) return [];

  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatPendingInvites(invites: string[]): string {
  return invites.join(",");
}

export class FeishuDataSource implements DataSource {
  private userRecordIdMap = new Map<string, string>();
  private teamRecordIdMap = new Map<string, string>();
  private reverseUserMap = new Map<string, string>();
  private reverseTeamMap = new Map<string, string>();
  private initialized = false;

  private writeCache = new Map<string, { status: string; updatedAt: number }>();

  constructor(
    private readonly client: FeishuClient,
    private readonly appToken: string,
    private readonly userTableId: string,
    private readonly teamTableId: string,
    private readonly systemTableId: string
  ) {}

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    await this.buildUserRecordIdMap();
    await this.buildTeamRecordIdMap();
    this.initialized = true;
  }

  private async buildUserRecordIdMap(): Promise<void> {
    const records = await this.client.listRecords(this.appToken, this.userTableId);
    this.userRecordIdMap.clear();
    this.reverseUserMap.clear();

    for (const record of records) {
      const builderId = this.extractBuilderIdFromRecord(record);
      if (!builderId) continue;
      this.userRecordIdMap.set(builderId, record.record_id);
      this.reverseUserMap.set(record.record_id, builderId);
    }
  }

  private async buildTeamRecordIdMap(): Promise<void> {
    const records = await this.client.listRecords(this.appToken, this.teamTableId);
    this.teamRecordIdMap.clear();
    this.reverseTeamMap.clear();

    for (const record of records) {
      const teamId = this.extractTeamIdFromRecord(record);
      if (!teamId) continue;
      this.teamRecordIdMap.set(teamId, record.record_id);
      this.reverseTeamMap.set(record.record_id, teamId);
    }
  }

  private extractBuilderIdFromRecord(record: FeishuRecord): string | null {
    const parsed = parseTextField(record.fields[FIELD_BUILDER_ID]).trim();
    return parsed || null;
  }

  private extractTeamIdFromRecord(record: FeishuRecord): string | null {
    const parsed = formatTeamId(record.fields[FIELD_TEAM_ID]);
    return parsed || null;
  }

  private async findUserRecordId(builderId: string): Promise<string | null> {
    await this.ensureInitialized();
    return this.userRecordIdMap.get(builderId) ?? null;
  }

  private async findTeamRecordId(teamId: string): Promise<string | null> {
    await this.ensureInitialized();
    return this.teamRecordIdMap.get(teamId) ?? null;
  }

  private async resolveTeamIdFromRelation(relationIds: string[]): Promise<string | null> {
    if (relationIds.length === 0) return null;
    await this.ensureInitialized();
    return this.reverseTeamMap.get(relationIds[0]) ?? null;
  }

  private async resolveBuilderIdsFromRelation(relationIds: string[]): Promise<string[]> {
    if (relationIds.length === 0) return [];
    await this.ensureInitialized();

    return relationIds
      .map((recordId) => this.reverseUserMap.get(recordId))
      .filter((builderId): builderId is string => Boolean(builderId));
  }

  private mapUser(record: FeishuRecord, teamId: string | null): User {
    const fields = record.fields;

    return {
      builderId: parseTextField(fields[FIELD_BUILDER_ID]).trim(),
      name: parseTextField(fields[FIELD_NAME]),
      phone: parseTextField(fields[FIELD_PHONE]),
      email: parseTextField(fields[FIELD_EMAIL]),
      avatar: parseAttachmentUrl(fields[FIELD_AVATAR]) || parseTextField(fields[FIELD_AVATAR]),
      role: parseSelect(fields[FIELD_ROLE]) as User["role"],
      bio: parseTextField(fields[FIELD_BIO]),
      teamId,
      abnormalMark: parseCheckbox(fields[FIELD_ABNORMAL]) ? "\u5f02\u5e38\u6807\u8bb0" : null,
    };
  }

  private async mapTeam(record: FeishuRecord): Promise<Team> {
    const fields = record.fields;
    const captainIds = await this.resolveBuilderIdsFromRelation(
      parseRelationIds(fields[FIELD_TEAM_CAPTAIN])
    );
    const memberIds = await this.resolveBuilderIdsFromRelation(
      parseRelationIds(fields[FIELD_TEAM_MEMBERS])
    );

    return {
      teamId: formatTeamId(fields[FIELD_TEAM_ID]),
      name: parseTextField(fields[FIELD_TEAM_NAME]),
      slogan: parseTextField(fields[FIELD_TEAM_SLOGAN]),
      captainId: captainIds[0] ?? "",
      memberIds,
      pendingInvites: parsePendingInvites(fields[FIELD_TEAM_PENDING]),
      status: parseSelect(fields[FIELD_TEAM_STATUS]) as Team["status"],
      abnormalMark: parseCheckbox(fields[FIELD_ABNORMAL]) ? "\u5f02\u5e38\u6807\u8bb0" : null,
    };
  }

  async getUserByBuilderId(builderId: string): Promise<User | null> {
    await this.ensureInitialized();
    const record = await this.client.searchRecords(
      this.appToken,
      this.userTableId,
      FIELD_BUILDER_ID,
      builderId
    );
    if (!record) return null;

    const teamId = await this.resolveTeamIdFromRelation(
      parseRelationIds(record.fields[FIELD_TEAM_REF])
    );

    return this.mapUser(record, teamId);
  }

  async getTeamByTeamId(teamId: string): Promise<Team | null> {
    await this.ensureInitialized();
    const record = await this.client.searchRecords(
      this.appToken,
      this.teamTableId,
      FIELD_TEAM_ID,
      teamId
    );
    if (!record) return null;
    return this.mapTeam(record);
  }

  async getAllTeams(): Promise<Team[]> {
    await this.ensureInitialized();
    const records = await this.client.listRecords(this.appToken, this.teamTableId);
    const teams = await Promise.all(records.map((record) => this.mapTeam(record)));

    const now = Date.now();
    for (const team of teams) {
      const cached = this.writeCache.get(team.teamId);
      if (cached && now - cached.updatedAt < 60000) {
        team.status = cached.status as Team["status"];
      }
    }

    for (const [teamId, cached] of this.writeCache) {
      if (now - cached.updatedAt >= 60000) {
        this.writeCache.delete(teamId);
      }
    }

    return teams;
  }

  async getSystemStatus(): Promise<SystemConfig> {
    const records = await this.client.listRecords(this.appToken, this.systemTableId);
    if (records.length === 0) {
      return { marqueeNotice: "", endTime: "", forceDisbandTrigger: null };
    }

    const fields = records[0].fields;
    return {
      marqueeNotice: parseTextField(fields[FIELD_SYS_NOTICE]),
      endTime: parseDate(fields[FIELD_SYS_END_TIME]),
      forceDisbandTrigger: parseCheckbox(fields[FIELD_SYS_DISBAND]) ? "\u89e6\u53d1" : null,
    };
  }

  async getInvitesForUser(builderId: string): Promise<InviteInfo[]> {
    const teams = await this.getAllTeams();
    const invites: InviteInfo[] = [];

    for (const team of teams) {
      if (!team.pendingInvites.includes(builderId)) continue;
      const captain = await this.getUserByBuilderId(team.captainId);
      invites.push({
        teamId: team.teamId,
        teamName: team.name,
        captainName: captain?.name ?? "\u672a\u77e5",
      });
    }

    return invites;
  }

  async createTeam(team: Team): Promise<void> {
    const captainRecordId = await this.findUserRecordId(team.captainId);
    if (!captainRecordId) {
      throw new Error(`Captain record not found for ${team.captainId}`);
    }

    const memberRecordIds: string[] = [];
    for (const memberId of team.memberIds) {
      const recordId = await this.findUserRecordId(memberId);
      if (recordId) {
        memberRecordIds.push(recordId);
      }
    }

    const fields: Record<string, unknown> = {
      [FIELD_TEAM_ID]: team.teamId,
      [FIELD_TEAM_NAME]: team.name,
      [FIELD_TEAM_CAPTAIN]: [captainRecordId],
      [FIELD_TEAM_MEMBERS]: memberRecordIds,
      [FIELD_TEAM_MEMBER_COUNT]: memberRecordIds.length,
      [FIELD_TEAM_STATUS]: team.status,
    };

    if (team.slogan) {
      fields[FIELD_TEAM_SLOGAN] = team.slogan;
    }
    if (team.pendingInvites.length > 0) {
      fields[FIELD_TEAM_PENDING] = formatPendingInvites(team.pendingInvites);
    }

    const created = await this.client.createRecord(this.appToken, this.teamTableId, fields);
    this.teamRecordIdMap.set(team.teamId, created.record_id);
    this.reverseTeamMap.set(created.record_id, team.teamId);
  }

  async updateUserTeamId(builderId: string, teamId: string | null): Promise<void> {
    const userRecordId = await this.findUserRecordId(builderId);
    if (!userRecordId) {
      throw new Error(`User record not found for ${builderId}`);
    }

    const fields: Record<string, unknown> = {
      [FIELD_TEAM_REF]: [],
    };

    if (teamId) {
      const teamRecordId = await this.findTeamRecordId(teamId);
      if (!teamRecordId) {
        throw new Error(`Team record not found for ${teamId}`);
      }
      fields[FIELD_TEAM_REF] = [teamRecordId];
    }

    await this.client.updateRecord(this.appToken, this.userTableId, userRecordId, fields);
  }

  async updateUserAbnormalMark(builderId: string, mark: string | null): Promise<void> {
    const userRecordId = await this.findUserRecordId(builderId);
    if (!userRecordId) {
      throw new Error(`User record not found for ${builderId}`);
    }

    await this.client.updateRecord(this.appToken, this.userTableId, userRecordId, {
      [FIELD_ABNORMAL]: mark ? "true" : "",
    });
  }

  async addTeamMember(teamId: string, builderId: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    const userRecordId = await this.findUserRecordId(builderId);
    if (!userRecordId) {
      throw new Error(`User record not found for ${builderId}`);
    }

    const currentTeam = await this.getTeamByTeamId(teamId);
    if (!currentTeam) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const memberRecordIds: string[] = [];
    for (const memberId of currentTeam.memberIds) {
      const recordId = await this.findUserRecordId(memberId);
      if (recordId) {
        memberRecordIds.push(recordId);
      }
    }

    if (!memberRecordIds.includes(userRecordId)) {
      memberRecordIds.push(userRecordId);
    }

    await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_MEMBERS]: memberRecordIds,
      [FIELD_TEAM_MEMBER_COUNT]: memberRecordIds.length,
    });
  }

  async addPendingInvite(teamId: string, builderId: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    const currentTeam = await this.getTeamByTeamId(teamId);
    if (!currentTeam) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const pendingInvites = currentTeam.pendingInvites.includes(builderId)
      ? currentTeam.pendingInvites
      : [...currentTeam.pendingInvites, builderId];

    await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_PENDING]: formatPendingInvites(pendingInvites),
    });
  }

  async removePendingInvite(teamId: string, builderId: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    const currentTeam = await this.getTeamByTeamId(teamId);
    if (!currentTeam) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const pendingInvites = currentTeam.pendingInvites.filter((id) => id !== builderId);
    await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_PENDING]: formatPendingInvites(pendingInvites),
    });
  }

  async removePendingInviteFromAllTeamsExcept(builderId: string, excludeTeamId: string): Promise<void> {
    const teams = await this.getAllTeams();

    for (const team of teams) {
      if (team.teamId === excludeTeamId) continue;
      if (team.pendingInvites.includes(builderId)) {
        await this.removePendingInvite(team.teamId, builderId);
      }
    }
  }

  async updateTeamName(teamId: string, name: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_NAME]: name,
    });
  }

  async updateTeamSlogan(teamId: string, slogan: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_SLOGAN]: slogan,
    });
  }

  async updateTeamStatus(teamId: string, status: string): Promise<void> {
    const teamRecordId = await this.findTeamRecordId(teamId);
    if (!teamRecordId) {
      throw new Error(`Team record not found for ${teamId}`);
    }

    const result = await this.client.updateRecord(this.appToken, this.teamTableId, teamRecordId, {
      [FIELD_TEAM_STATUS]: status,
    });
    this.writeCache.set(teamId, { status, updatedAt: Date.now() });
  }
}
