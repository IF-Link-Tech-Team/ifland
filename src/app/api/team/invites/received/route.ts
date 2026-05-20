import { NextResponse } from "next/server";
import { getCurrentBuilderId } from "@/lib/auth";
import { getDataSource } from "@/lib/data-source";

export async function GET() {
  const builderId = getCurrentBuilderId();

  if (!builderId) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const ds = getDataSource();
  const invites = await ds.getInvitesForUser(builderId);

  return NextResponse.json({
    ok: true,
    data: invites,
  });
}