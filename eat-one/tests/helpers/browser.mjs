import { chromium } from "playwright-core";
import { access, mkdtemp, rm } from "node:fs/promises";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";

const root = path.resolve(import.meta.dirname, "../..");
const exec = promisify(execFile);

export async function launchBrowser() {
  if (process.env.CHROME_PATH) {
    return chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH,
    });
  }
  const candidates = [
    chromium.executablePath(),
    process.env.PROGRAMFILES &&
      path.join(
        process.env.PROGRAMFILES,
        "Google/Chrome/Application/chrome.exe",
      ),
    process.env.PROGRAMFILES &&
      path.join(
        process.env.PROGRAMFILES,
        "Microsoft/Edge/Application/msedge.exe",
      ),
    process.env.LOCALAPPDATA &&
      path.join(
        process.env.LOCALAPPDATA,
        "Google/Chrome/Application/chrome.exe",
      ),
    process.env["PROGRAMFILES(X86)"] &&
      path.join(
        process.env["PROGRAMFILES(X86)"],
        "Microsoft/Edge/Application/msedge.exe",
      ),
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  for (const executablePath of candidates) {
    try {
      await access(executablePath);
    } catch {
      continue;
    }
    return chromium.launch({ headless: true, executablePath });
  }
  throw new Error(
    "No Chromium browser found. Set CHROME_PATH to your Chrome, Edge or Chromium executable.",
  );
}

export async function startTestStore({ port, catalog = false }) {
  const temp = await mkdtemp(path.join(tmpdir(), "eatone-browser-"));
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    SITE_ORIGIN: base,
    NODE_ENV: "development",
    SERVE_BUILT: "true",
    VERCEL: "",
    DATABASE_URL: "",
    MONGODB_URI: "",
    VERCEL: "",
    BLOB_READ_WRITE_TOKEN: "",
    BLOB_STORE_ID: "",
    SQLITE_PATH: path.join(temp, "test.sqlite"),
    PAYMENTS_MODE: "test",
    ADMIN_EMAIL: "admin@browser.test",
    ADMIN_PASSWORD: "ABrowserAdmin!2026",
  };
  let server;
  const close = async () => {
    if (server?.pid && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
    await rm(temp, { recursive: true, force: true });
  };
  try {
    await exec(process.execPath, ["server/create-admin.mjs"], {
      cwd: root,
      env,
      timeout: 20000,
    });
    if (catalog)
      await exec(process.execPath, ["server/import-eatone-products.mjs"], {
        cwd: root,
        env,
        timeout: 20000,
      });
    server = spawn(process.execPath, ["server/index.mjs"], {
      cwd: root,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(
        () => reject(new Error(`Test server startup timeout: ${output}`)),
        20000,
      );
      server.stderr.on("data", (b) => {
        output += b;
      });
      server.stdout.on("data", (b) => {
        output += b;
        if (output.includes("EatOne is running")) {
          clearTimeout(timer);
          resolve();
        }
      });
      server.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      server.once("exit", () => {
        clearTimeout(timer);
        reject(new Error(`Test server exited: ${output}`));
      });
    });
    return { base, env, close };
  } catch (error) {
    await close();
    throw error;
  }
}
