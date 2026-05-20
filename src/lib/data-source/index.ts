import { FeishuClient } from "@/lib/feishu-client";
import { MockDataSource } from "./mock";
import { FeishuDataSource } from "./feishu";
import type { DataSource } from "./types";

export function getDataSource(): DataSource {
  const source = process.env.DATA_SOURCE || "mock";

  if (source === "feishu") {
    const appId = process.env.FEISHU_APP_ID;
    const appSecret = process.env.FEISHU_APP_SECRET;
    const appToken = process.env.FEISHU_BASE_APP_TOKEN;
    const userTableId = process.env.FEISHU_TABLE_ID_USERS;
    const teamTableId = process.env.FEISHU_TABLE_ID_TEAMS;
    const systemTableId = process.env.FEISHU_TABLE_ID_SYSTEM;

    if (!appId || !appSecret || !appToken || !userTableId || !teamTableId || !systemTableId) {
      throw new Error("飞书环境变量未完整配置，缺少 FEISHU_APP_ID /APP_SECRET/BASE_APP_TOKEN/TABLE_ID");
    }

    const client = new FeishuClient(appId, appSecret);
    return new FeishuDataSource(client, appToken, userTableId, teamTableId, systemTableId);
  }

  return new MockDataSource();
}