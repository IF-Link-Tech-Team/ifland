import { NextResponse } from "next/server";
import { readMockData, writeMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

export async function POST(request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const body = (await request.json()) as { teamId: string };
  const { teamId } = body;

  if (!teamId) {
    return NextResponse.json({ ok: false, error: "请提供队伍 ID" }, { status: 400 });
  }

  const data = readMockData();
  const currentUser = data.users.find((u) => u.builderId === builderId);
  if (!currentUser) {
    return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
  }

  if (currentUser.teamId !== null) {
    return NextResponse.json({ ok: false, error: "你已加入队伍，不能接受其他邀请" }, { status: 400 });
  }

  const targetTeam = data.teams.find((t) => t.teamId === teamId);
  if (!targetTeam) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  if (!targetTeam.pendingInvites.includes(builderId)) {
    return NextResponse.json({ ok: false, error: "你不在该队伍的邀请列表中" }, { status: 400 });
  }

  if (targetTeam.memberIds.length >= 3) {
    return NextResponse.json({ ok: false, error: "队伍已满" }, { status: 400 });
  }

  targetTeam.memberIds.push(builderId);
  targetTeam.pendingInvites = targetTeam.pendingInvites.filter((id) => id !== builderId);

  currentUser.teamId = teamId;

  for (const otherTeam of data.teams) {
    if (otherTeam.teamId === teamId) continue;
    otherTeam.pendingInvites = otherTeam.pendingInvites.filter((id) => id !== builderId);
  }

  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({
    ok: true,
    data: { builderId, teamId, teamName: targetTeam.name },
  });
}
