import { NextResponse } from "next/server";
import { readMockData, writeMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

export async function PUT(request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const body = (await request.json()) as { teamId: string; name: string };
  const { teamId, name } = body;

  if (!teamId || !name) {
    return NextResponse.json({ ok: false, error: "参数不完整" }, { status: 400 });
  }

  const data = readMockData();
  const team = data.teams.find((t) => t.teamId === teamId);

  if (!team) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  if (team.captainId !== builderId) {
    return NextResponse.json({ ok: false, error: "仅队长可修改队名" }, { status: 403 });
  }

  team.name = name;
  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({ ok: true, data: { teamId, name } });
}
