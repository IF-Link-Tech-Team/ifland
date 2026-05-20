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
  const targetTeam = data.teams.find((t) => t.teamId === teamId);

  if (!targetTeam) {
    return NextResponse.json({ ok: false, error: "队伍不存在" }, { status: 404 });
  }

  targetTeam.pendingInvites = targetTeam.pendingInvites.filter((id) => id !== builderId);

  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({ ok: true, data: { teamId } });
}
