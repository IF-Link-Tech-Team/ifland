import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";

export async function GET() {
  const ds = getDataSource();
  const teams = await ds.getAllTeams();

  return NextResponse.json({
    ok: true,
    data: teams,
  });
}