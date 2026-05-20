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
  const targetTeam = await ds.getTeamByTeamId(teamId);

  if (!targetTeam) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  await ds.removePendingInvite(teamId, builderId);

  return NextResponse.json({ ok: true, data: { teamId } });
}