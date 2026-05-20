import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readMockData } from "@/lib/mock";

export function getCurrentBuilderId(): string | null {
  const cookieStore = cookies();
  return cookieStore.get("auth_token")?.value ?? null;
}

export function getCurrentUser() {
  const builderId = getCurrentBuilderId();
  if (!builderId) return null;
  const data = readMockData();
  return data.users.find((u) => u.builderId === builderId) ?? null;
}
