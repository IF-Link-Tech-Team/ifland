import { NextResponse } from "next/server";
import { readMockData } from "@/lib/mock";
import { getCurrentBuilderId } from "@/lib/auth";

export async function GET() {
  const builderId = getCurrentBuilderId();

  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const data = readMockData();

  await new Promise((resolve) => setTimeout(resolve, 500));

  const invites = data.teams
    .filter((team) => team.pendingInvites.includes(builderId))
    .map((team) => {
      const captain = data.users.find((u) => u.builderId === team.captainId);
      return {
        teamId: team.teamId,
        teamName: team.name,
        captainName: captain?.name ?? "未知",
      };
    });

  return NextResponse.json({
    ok: true,
    data: invites,
  });
}
