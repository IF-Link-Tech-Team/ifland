import { NextResponse } from "next/server";
import { getCurrentBuilderId } from "@/lib/auth";
import { getDataSource } from "@/lib/data-source";

export async function POST(_request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const ds = getDataSource();
  const currentUser = await ds.getUserByBuilderId(builderId);

  if (!currentUser) {
    return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
  }

  if (!currentUser.teamId) {
    return NextResponse.json({ ok: false, error: "你尚未加入队伍" }, { status: 400 });
  }

  const team = await ds.getTeamByTeamId(currentUser.teamId);
  if (team && team.captainId === builderId) {
    return NextResponse.json({ ok: false, error: "队长不能申请离队，请联系管理员解散队伍" }, { status: 400 });
  }

  await ds.updateUserAbnormalMark(builderId, "已申请离队（等待管理员处理）");

  return NextResponse.json({ ok: true, data: { builderId } });
}