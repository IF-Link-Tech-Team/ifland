import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";

export async function GET() {
  const ds = getDataSource();
  const systemConfig = await ds.getSystemStatus();

  return NextResponse.json({
    ok: true,
    data: {
      marqueeNotice: systemConfig.marqueeNotice,
      endTime: systemConfig.endTime,
    },
  });
}