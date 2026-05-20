import { NextResponse } from "next/server";
import { readMockData } from "@/lib/mock";

export async function GET() {
  const data = readMockData();

  await new Promise((resolve) => setTimeout(resolve, 500));

  return NextResponse.json({
    ok: true,
    data: {
      marqueeNotice: data.system.marqueeNotice,
      endTime: data.system.endTime,
    },
  });
}
