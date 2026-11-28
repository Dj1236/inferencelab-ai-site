import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const widths = [360, 768, 1280];
const shots = process.env.SCREENSHOT_DIR;

for (const width of widths) {
  test.describe(`${width}px`, () => {
    // Axe runs on the settled page: scroll-driven reveals are skipped, so no text is measured mid-fade.
    test.use({ viewport: { width, height: 900 }, reducedMotion: "reduce" });

    test("renders without horizontal scroll and passes axe", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Measure Intelligence. Engineer Inference.");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      if (shots) {
        await page.screenshot({ path: `${shots}/site-${width}-top.png` });
        await page.screenshot({ path: `${shots}/site-${width}-full.png`, fullPage: true });
      }
    });
  });
}

test("every in-page link resolves to an element", async ({ page }) => {
  await page.goto("/");
  const missing = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
      .map((a) => a.getAttribute("href")!.slice(1))
      .filter((id) => !document.getElementById(id)),
  );
  expect(missing).toEqual([]);
});

test("die lanes come from data: one lane and one table row per measured configuration", async ({ page }) => {
  await page.goto("/");
  const lanes = await page.locator("svg .lane").count();
  const rows = await page.locator("figure table tbody tr").count();
  expect(lanes).toBeGreaterThan(0);
  expect(lanes).toBe(rows);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("die is static", async ({ page }) => {
    await page.goto("/");
    const names = await page
      .locator(".lane-packets")
      .evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).animationName))]);
    expect(names).toEqual(["none"]);
  });
});

test("die pauses when scrolled out of view", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("figure svg")).toHaveAttribute("data-live", "");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator("figure svg")).toHaveAttribute("data-paused", "");
});
