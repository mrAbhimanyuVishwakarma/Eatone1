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
  await page.getByRole("heading", { name: /A little crunch/ }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/home-desktop.png",
    fullPage: true,
  });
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
    console.log("Rendered", route);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(store.base);
  await page.getByRole("heading", { name: /A little crunch/ }).waitFor();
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
