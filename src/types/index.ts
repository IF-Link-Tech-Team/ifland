export interface User {
  builderId: string;
  name: string;
  phone: string;
  email: string;
  avatar: string;
  role: "NAVIGATOR" | "WEAVER" | "LINKER" | "ARTIFICER" | "ANOMALY";
  bio: string;
  teamId: string | null;
  abnormalMark: string | null;
}

export interface Team {
  teamId: string;
  name: string;
  slogan: string;
  captainId: string;
  memberIds: string[];
  pendingInvites: string[];
  status: "头脑风暴中" | "开发中" | "Demo提交";
  abnormalMark: string | null;
}

export interface SystemConfig {
  marqueeNotice: string;
  endTime: string;
  forceDisbandTrigger: string | null;
}

export interface MockData {
  users: User[];
  teams: Team[];
  system: SystemConfig;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface AuthUser {
  builderId: string;
  name: string;
  role: string;
  teamId: string | null;
}
