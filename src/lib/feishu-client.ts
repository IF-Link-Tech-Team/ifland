const FEISHU_BASE_URL = "https://open.feishu.cn/open-apis";

interface TokenCache {
  token: string;
  expireAt: number;
}

export interface FeishuField {
  field_id: string;
  field_name: string;
  type: number;
  property?: Record<string, unknown>;
}

export interface FeishuRecord {
  record_id: string;
  fields: Record<string, unknown>;
}

class FeishuClient {
  private tokenCache: TokenCache | null = null;
  private fieldCache: Map<string, FeishuField[]> = new Map();
  private appId: string;
  private appSecret: string;

  constructor(appId: string, appSecret: string) {
    this.appId = appId;
    this.appSecret = appSecret;
  }

  async getTenantAccessToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expireAt > Date.now()) {
      return this.tokenCache.token;
    }

    const url = `${FEISHU_BASE_URL}/auth/v3/tenant_access_token/internal`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: this.appId,
        app_secret: this.appSecret,
      }),
    });

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`获取飞书 tenant_access_token 失败: ${data.msg}`);
    }

    const expireSeconds = data.expire || 7200;
    this.tokenCache = {
      token: data.tenant_access_token,
      expireAt: Date.now() + (expireSeconds - 300) * 1000,
    };

    return data.tenant_access_token;
  }

  private async authHeaders(): Promise<Record<string, string>> {
    const token = await this.getTenantAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }

  async listFields(appToken: string, tableId: string): Promise<FeishuField[]> {
    const cacheKey = `${appToken}:${tableId}`;
    if (this.fieldCache.has(cacheKey)) {
      return this.fieldCache.get(cacheKey)!;
    }

    const fields: FeishuField[] = [];
    let hasMore = true;
    let pageToken = "";

    while (hasMore) {
      const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/fields?page_size=100${pageToken ? `&page_token=${encodeURIComponent(pageToken)}` : ""}`;
      const headers = await this.authHeaders();
      const res = await fetch(url, { headers });
      const data = await res.json();

      if (data.code !== 0) {
        throw new Error(`获取字段列表失败: ${data.msg}`);
      }

      fields.push(...(data.data.items || []));
      hasMore = data.data.has_more || false;
      pageToken = data.data.page_token || "";
    }

    this.fieldCache.set(cacheKey, fields);
    return fields;
  }

  async searchRecords(
    appToken: string,
    tableId: string,
    fieldName: string,
    fieldValue: string | number
  ): Promise<FeishuRecord | null> {
    const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/records/search`;
    const headers = await this.authHeaders();

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        filter: {
          conjunction: "and",
          conditions: [
            {
              field_name: fieldName,
              operator: "is",
              value: [String(fieldValue)],
            },
          ],
        },
      }),
    });

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`查询记录失败: ${data.msg}`);
    }

    const items = data.data?.items || [];
    if (items.length === 0) return null;

    return items[0] as FeishuRecord;
  }

  async getRecord(appToken: string, tableId: string, recordId: string): Promise<FeishuRecord> {
    const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`;
    const headers = await this.authHeaders();
    const res = await fetch(url, { headers });
    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`获取记录失败: ${data.msg}`);
    }
    return data.data.record as FeishuRecord;
  }

  async listRecords(appToken: string, tableId: string): Promise<FeishuRecord[]> {
    const records: FeishuRecord[] = [];
    let hasMore = true;
    let pageToken = "";

    while (hasMore) {
      const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/records?page_size=100&t=${Date.now()}${pageToken ? `&page_token=${encodeURIComponent(pageToken)}` : ""}`;
      const headers = await this.authHeaders();
      const res = await fetch(url, { headers });
      const data = await res.json();

      if (data.code !== 0) {
        throw new Error(`获取记录列表失败: ${data.msg}`);
      }

      records.push(...(data.data?.items || []));
      hasMore = data.data?.has_more || false;
      pageToken = data.data?.page_token || "";
    }

    return records;
  }

  async createRecord(
    appToken: string,
    tableId: string,
    fields: Record<string, unknown>
  ): Promise<FeishuRecord> {
    const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/records`;
    const headers = await this.authHeaders();

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ fields }),
    });

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`创建记录失败: ${data.msg} | fields=${JSON.stringify(fields)}`);
    }

    return data.data.record as FeishuRecord;
  }

  async updateRecord(
    appToken: string,
    tableId: string,
    recordId: string,
    fields: Record<string, unknown>
  ): Promise<FeishuRecord> {
    const url = `${FEISHU_BASE_URL}/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`;
    const headers = await this.authHeaders();

    const res = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify({ fields }),
    });

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`更新记录失败: ${data.msg} | fields=${JSON.stringify(fields)}`);
    }

    return data.data.record as FeishuRecord;
  }

  clearFieldCache(): void {
    this.fieldCache.clear();
  }
}

export { FeishuClient };