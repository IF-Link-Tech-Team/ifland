import { NextResponse } from "next/server";
import { readMockData, writeMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

export async function POST(_request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const data = readMockData();
  const currentUser = data.users.find((u) => u.builderId === builderId);

  if (!currentUser) {
    return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
  }

  if (!currentUser.teamId) {
    return NextResponse.json({ ok: false, error: "你尚未加入队伍" }, { status: 400 });
  }

  const team = data.teams.find((t) => t.teamId === currentUser.teamId);
  if (team && team.captainId === builderId) {
    return NextResponse.json({ ok: false, error: "队长不能申请离队，请联系管理员解散队伍" }, { status: 400 });
  }

  currentUser.abnormalMark = "已申请离队（等待管理员处理）";

  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({ ok: true, data: { builderId } });
}
