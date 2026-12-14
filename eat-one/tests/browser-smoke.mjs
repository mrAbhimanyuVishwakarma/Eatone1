import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { launchBrowser, startTestStore } from "./helpers/browser.mjs";

const store = await startTestStore({ port: 3101, catalog: true });
let browser;
try {
  browser = await launchBrowser();
  await fs.mkdir("test-results", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(store.base);
  await page.getByRole("heading", { name: /One laddoo/i }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/home-desktop.png",
    fullPage: true,
  });
  assert.equal(
    await page.locator("text=Pack my box").count(),
    0,
    "Pack my box should be completely removed",
  );
  await page.locator(".hero-food").waitFor();
  await page
    .locator(".home-filter-chips")
    .getByRole("tab", { name: "Granola", exact: true })
    .click();
  assert.equal(
    await page.locator(".arrivals .product-card").count(),
    1,
    "Granola filter should narrow A few good things to 1 product",
  );
  for (const route of [
    "/shop",
    "/login",
    "/wishlist",
    "/our-story",
    "/journal",
    "/policies/shipping",
    "/admin",
  ]) {
    const response = await page.goto(store.base + route);
    assert.equal(response.status(), 200, route);
    await page.locator("main").waitFor();
    assert.ok(await page.locator("main").innerText(), `Empty route ${route}`);
    if (route === "/journal") {
      const journalImages = page.locator(".journal-grid img");
      assert.equal(await journalImages.count(), 3, "Journal should show three images");
      for (let index = 0; index < 3; index += 1) {
        const box = await journalImages.nth(index).boundingBox();
        assert.ok(
          box && Math.abs(box.width - box.height) <= 2,
          `Journal image ${index + 1} should preserve its square composition`,
        );
      }
      await page.screenshot({
        path: "test-results/journal-desktop.png",
        fullPage: true,
      });
    }
    console.log("Rendered", route);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(store.base);
  await page.getByRole("heading", { name: /One laddoo/i }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/home-mobile.png",
    fullPage: true,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    "Mobile page overflows",
  );
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await page
    .locator(".mobile-nav")
    .getByRole("link", { name: "Shop all", exact: true })
    .click();
  await page.getByRole("heading", { name: /Find your happy/ }).waitFor();
  await page.getByRole("button", { name: "Open shopping bag" }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Desktop and mobile smoke tests passed against an isolated test store.",
  );
} finally {
  try {
    await browser?.close();
  } finally {
    await store.close();
  }
}
