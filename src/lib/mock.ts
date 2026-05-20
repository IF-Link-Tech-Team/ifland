import fs from "fs";
import path from "path";
import type { MockData } from "@/types";

const mockDataPath = path.join(process.cwd(), "src/mocks/mock_data.json");

const GLOBAL_KEY = "__IFLAND_MOCK_STORE__" as const;

declare global {
  // eslint-disable-next-line no-var
  var __IFLAND_MOCK_STORE__: MockData | undefined;
}

function loadFromDisk(): MockData {
  const raw = fs.readFileSync(mockDataPath, "utf-8");
  return JSON.parse(raw) as MockData;
}

export function readMockData(): MockData {
  if (!globalThis[GLOBAL_KEY]) {
    globalThis[GLOBAL_KEY] = loadFromDisk();
  }
  return JSON.parse(JSON.stringify(globalThis[GLOBAL_KEY])) as MockData;
}

export function writeMockData(data: MockData): void {
  const cloned = JSON.parse(JSON.stringify(data)) as MockData;
  globalThis[GLOBAL_KEY] = cloned;
}

export function saveMockDataToDisk(): void {
  if (globalThis[GLOBAL_KEY]) {
    try {
      fs.writeFileSync(mockDataPath, JSON.stringify(globalThis[GLOBAL_KEY], null, 2), "utf-8");
    } catch {
      // Next.js dev 模式下 fs.writeFileSync 可能不生效
    }
  }
}

export function reloadMockDataFromDisk(): void {
  globalThis[GLOBAL_KEY] = loadFromDisk();
}
