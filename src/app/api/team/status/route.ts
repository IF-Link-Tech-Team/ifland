import { NextResponse } from "next/server";
import { readMockData, writeMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

const VALID_STATUSES = ["头脑风暴中", "开发中", "Demo提交"] as const;

export async function PUT(request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const body = (await request.json()) as { teamId: string; status: string };
  const { teamId, status } = body;

  if (!teamId || !status) {
    return NextResponse.json({ ok: false, error: "参数不完整" }, { status: 400 });
  }

  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    return NextResponse.json({ ok: false, error: "无效的状态值" }, { status: 400 });
  }

  const data = readMockData();
  const team = data.teams.find((t) => t.teamId === teamId);

  if (!team) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  if (team.captainId !== builderId) {
    return NextResponse.json({ ok: false, error: "仅队长可修改状态" }, { status: 403 });
  }

  team.status = status as (typeof VALID_STATUSES)[number];
  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({ ok: true, data: { teamId, status } });
}
