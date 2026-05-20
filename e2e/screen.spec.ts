import { test, expect } from "@playwright/test";

test("/screen 无需登录即可访问", async ({ page }) => {
  await page.goto("/screen");
  await expect(page.locator("h2")).toContainText("全场队伍状态");
});

test("/screen 展示倒计时", async ({ page }) => {
  await page.goto("/screen");
  const countdown = page.locator("text=距离比赛结束");
  await expect(countdown).toBeVisible();
});

test("/screen 展示队伍看板", async ({ page }) => {
  await page.goto("/screen");
  await expect(page.locator("text=CyberPioneers")).toBeVisible();
  await expect(page.locator("text=HardwareHeroes")).toBeVisible();
});

test("/screen 三个状态列存在", async ({ page }) => {
  await page.goto("/screen");
  await expect(page.locator("text=头脑风暴中")).toBeVisible();
  await expect(page.locator("text=开发中")).toBeVisible();
  await expect(page.locator("text=Demo提交")).toBeVisible();
});

test("/screen 无跑马灯时横幅隐藏", async ({ page }) => {
  await page.goto("/screen");
  const marquee = page.locator(".animate-marquee");
  await expect(marquee).toHaveCount(0);
});
