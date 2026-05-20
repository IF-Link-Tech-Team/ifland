import { NextResponse } from "next/server";
import { getCurrentBuilderId } from "@/lib/auth";
import { getDataSource } from "@/lib/data-source";

export async function PUT(request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const body = (await request.json()) as { teamId: string; slogan: string };
  const { teamId, slogan } = body;
  if (!teamId) {
    return NextResponse.json({ ok: false, error: "参数不完整" }, { status: 400 });
  }

  const ds = getDataSource();
  const team = await ds.getTeamByTeamId(teamId);

  if (!team) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  if (team.captainId !== builderId) {
    return NextResponse.json({ ok: false, error: "仅队长可修改宣言" }, { status: 403 });
  }

  await ds.updateTeamSlogan(teamId, slogan);

  return NextResponse.json({ ok: true, data: { teamId, slogan } });
}