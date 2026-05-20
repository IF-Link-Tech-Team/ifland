import { cookies } from "next/headers";
import { getDataSource } from "@/lib/data-source";
import type { User } from "@/types";

export function getCurrentBuilderId(): string | null {
  const cookieStore = cookies();
  return cookieStore.get("auth_token")?.value ?? null;
}

export async function getCurrentUser(): Promise<User | null> {
  const builderId = getCurrentBuilderId();
  if (!builderId) return null;
  const ds = getDataSource();
  return ds.getUserByBuilderId(builderId);
}