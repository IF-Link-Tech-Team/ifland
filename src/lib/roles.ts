const ROLE_LABELS: Record<string, string> = {
  NAVIGATOR: "引航者",
  WEAVER: "编织者",
  LINKER: "链接者",
  ARTIFICER: "造物者",
  ANOMALY: "破壁者",
};

export function getRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}
