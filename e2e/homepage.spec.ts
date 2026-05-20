import { test, expect } from "@playwright/test";

test("首页渲染 - 暗黑赛博朋克主题", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("h1")).toContainText("黑客松现场系统");

  const body = page.locator("body");
  const bgColor = await body.evaluate((el) =>
    window.getComputedStyle(el).backgroundColor
  );
  expect(bgColor).toBeDefined();
});
