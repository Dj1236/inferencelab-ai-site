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
  const rows = await page.locator("section[aria-labelledby=hero-title] figure table tbody tr").count();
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
  await expect(page.locator("section[aria-labelledby=hero-title] figure svg")).toHaveAttribute("data-live", "");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator("section[aria-labelledby=hero-title] figure svg")).toHaveAttribute("data-paused", "");
});

test("architecture explorer switches backend and step", async ({ page }) => {
  await page.goto("/");
  const arch = page.locator("#architecture");
  await arch.getByRole("button", { name: "llama.cpp path" }).click();
  await arch.getByRole("button", { name: /Prefill/ }).click();
  await expect(arch.getByRole("button", { name: /Prefill/ })).toHaveAttribute("aria-pressed", "true");
  await expect(arch.locator("[aria-live=polite]")).toContainText("llama-server child");
  await expect(arch.locator(".arch-node[data-on]")).toHaveCount(2);
});

test("benchmark explorer switches view and hides a series", async ({ page }) => {
  await page.goto("/");
  const bench = page.locator("#benchmarks");
  await bench.getByRole("button", { name: "Queue wait" }).click();
  await expect(bench.getByRole("heading", { name: "Queue wait vs concurrent clients" })).toBeVisible();
  const chart = bench.locator("svg[role=img]").first();
  const before = await chart.locator("path").count();
  await bench.getByRole("button", { name: /MLX 1\.5B 4-bit/ }).click();
  await expect(chart.locator("path")).toHaveCount(before - 1);
});

test("evidence wording survives rendering", async ({ page }) => {
  await page.goto("/");
  const text = await page.locator("main").innerText();
  expect(text).toContain("valid_with_caveats");
  expect(text).toContain("Automatic strict checks — human review pending.");
  expect(text).toContain("Not collected — 24 items");
  expect(text).toContain("Not benchmarked in this project.");
  expect(text).not.toContain("No results are shown here yet");
  expect(text).not.toMatch(/\b0\/24\b/);
});
