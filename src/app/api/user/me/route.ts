import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = getCurrentUser();

  if (!user) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  await new Promise((resolve) => setTimeout(resolve, 500));

  return NextResponse.json({
    ok: true,
    data: user,
  });
}
