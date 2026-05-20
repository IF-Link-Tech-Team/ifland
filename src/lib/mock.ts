import fs from "fs";
import path from "path";
import type { MockData } from "@/types";

const mockDataPath = path.join(process.cwd(), "src/mocks/mock_data.json");

let store: MockData | null = null;

export function readMockData(): MockData {
  if (!store) {
    const raw = fs.readFileSync(mockDataPath, "utf-8");
    store = JSON.parse(raw) as MockData;
  }
  return JSON.parse(JSON.stringify(store)) as MockData;
}

export function writeMockData(data: MockData): void {
  const cloned = JSON.parse(JSON.stringify(data)) as MockData;
  store = cloned;
  fs.writeFileSync(mockDataPath, JSON.stringify(cloned, null, 2), "utf-8");
}

export function saveMockDataToDisk(): void {
  if (store) {
    fs.writeFileSync(mockDataPath, JSON.stringify(store, null, 2), "utf-8");
  }
}

export function reloadMockDataFromDisk(): void {
  const raw = fs.readFileSync(mockDataPath, "utf-8");
  store = JSON.parse(raw) as MockData;
}
