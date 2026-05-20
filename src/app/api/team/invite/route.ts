import { NextResponse } from "next/server";
import { readMockData, writeMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

export async function POST(request: Request) {
  const builderId = getCurrentBuilderId();
  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const body = (await request.json()) as { targetBuilderId: string };
  const { targetBuilderId } = body;

  if (!targetBuilderId) {
    return NextResponse.json({ ok: false, error: "请提供目标 Builder 号" }, { status: 400 });
  }

  if (targetBuilderId === builderId) {
    return NextResponse.json({ ok: false, error: "不能邀请自己" }, { status: 400 });
  }

  const data = readMockData();
  const currentUser = data.users.find((u) => u.builderId === builderId);

  if (!currentUser) {
    return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
  }

  const targetUser = data.users.find((u) => u.builderId === targetBuilderId);
  if (!targetUser) {
    return NextResponse.json({ ok: false, error: "目标 Builder 号不存在" }, { status: 404 });
  }

  if (targetUser.teamId !== null) {
    return NextResponse.json({ ok: false, error: "该选手已组队" }, { status: 400 });
  }

  if (currentUser.teamId !== null) {
    const team = data.teams.find((t) => t.teamId === currentUser.teamId);
    if (team && team.pendingInvites.includes(targetBuilderId)) {
      return NextResponse.json({ ok: false, error: "已向该选手发送过邀请" }, { status: 400 });
    }
  }

  if (currentUser.teamId === null) {
    const maxNum = data.teams
      .map((t) => parseInt(t.teamId.split("-")[1], 10))
      .reduce((max, n) => (n > max ? n : max), 0);
    const newTeamId = `T-${String(maxNum + 1).padStart(3, "0")}`;

    const newTeam = {
      teamId: newTeamId,
      name: "新建队伍",
      slogan: "",
      captainId: builderId,
      memberIds: [builderId],
      pendingInvites: [targetBuilderId],
      status: "头脑风暴中" as const,
      abnormalMark: null,
    };

    data.teams.push(newTeam);
    currentUser.teamId = newTeamId;

    writeMockData(data);

    await new Promise((r) => setTimeout(r, 500));
    return NextResponse.json({
      ok: true,
      data: { teamId: newTeamId, teamName: "新建队伍", targetBuilderId },
    });
  }

  const team = data.teams.find((t) => t.teamId === currentUser.teamId);
  if (!team || team.captainId !== builderId) {
    return NextResponse.json({ ok: false, error: "仅队长可发送邀请" }, { status: 403 });
  }

  if (team.memberIds.length + team.pendingInvites.length >= 3) {
    return NextResponse.json({ ok: false, error: "队伍已满（含待处理邀请）" }, { status: 400 });
  }

  team.pendingInvites.push(targetBuilderId);

  writeMockData(data);

  await new Promise((r) => setTimeout(r, 500));
  return NextResponse.json({
    ok: true,
    data: { teamId: team.teamId, targetBuilderId },
  });
}
