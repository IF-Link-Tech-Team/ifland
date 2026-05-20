import { NextResponse } from "next/server";
import { getCurrentBuilderId } from "@/lib/auth";
import { getDataSource } from "@/lib/data-source";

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

  const ds = getDataSource();
  const currentUser = await ds.getUserByBuilderId(builderId);
  if (!currentUser) {
    return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
  }

  if (currentUser.teamId !== null) {
    return NextResponse.json({ ok: false, error: "你已加入队伍，不能接受其他邀请" }, { status: 400 });
  }

  const targetTeam = await ds.getTeamByTeamId(teamId);
  if (!targetTeam) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  if (!targetTeam.pendingInvites.includes(builderId)) {
    return NextResponse.json({ ok: false, error: "你不在该队伍的邀请列表中" }, { status: 400 });
  }

  if (targetTeam.memberIds.length >= 3) {
    return NextResponse.json({ ok: false, error: "队伍已满" }, { status: 400 });
  }

  await ds.addTeamMember(teamId, builderId);
  await ds.removePendingInvite(teamId, builderId);
  await ds.updateUserTeamId(builderId, teamId);
  await ds.removePendingInviteFromAllTeamsExcept(builderId, teamId);

  return NextResponse.json({
    ok: true,
    data: { builderId, teamId, teamName: targetTeam.name },
  });
}