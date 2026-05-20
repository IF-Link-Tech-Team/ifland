import { NextResponse } from "next/server";
import { readMockData } from "@/lib/mock";

export async function POST(request: Request) {
  const body = await request.json();
  const { builderId } = body as { builderId: string };

  if (!builderId) {
    return NextResponse.json({ ok: false, error: "请输入 Builder 号" }, { status: 400 });
  }

  const data = readMockData();
  const user = data.users.find((u) => u.builderId === builderId);

  if (!user) {
    return NextResponse.json({ ok: false, error: "Builder 号不存在" }, { status: 401 });
  }

  const response = NextResponse.json({
    builderId: user.builderId,
    name: user.name,
    role: user.role,
    teamId: user.teamId,
  });

  response.cookies.set("auth_token", user.builderId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
  });

  return response;
}
