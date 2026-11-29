import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const exec = promisify(execFile);
const app = path.resolve(import.meta.dirname, "..");
const repository = path.dirname(app);
const projects = path.dirname(repository);
const skills = path.resolve(
  process.env.SKILLS_ROOT || path.join(projects, "skills"),
);
const rea = path.resolve(process.env.REA_ROOT || path.join(projects, "rea"));
const output = path.join(
  app,
  "test-results",
  "tools",
  new Date().toISOString().replace(/[:.]/g, "-"),
);
const readJSON = async (file) => JSON.parse(await readFile(file, "utf8"));

async function run(args, cwd) {
  let stdout;
  try {
    ({ stdout } = await exec(process.execPath, args, {
      cwd,
      env: {
        ...process.env,
        DISABLE_TELEMETRY: "1",
        TMP: output,
        TEMP: output,
        TMPDIR: output,
      },
      timeout: 420000,
      maxBuffer: 16 * 1024 * 1024,
    }));
  } catch (error) {
    const report = path.join(output, "tool-error.txt");
    await writeFile(report, error.stdout || error.message);
    let failure;
    try {
      failure = JSON.parse(error.stdout);
    } catch {}
    throw new Error(
      `${failure ? `${failure.code}: ${failure.details?.reason || failure.message}` : error.message}\nFailure report: ${report}`,
    );
  }
  const result = JSON.parse(stdout);
  if (result.error)
    throw new Error(
      `Tool returned an error: ${result.message || result.error}`,
    );
  return result;
}

export function assertReaCoverage(evidence) {
  const view = evidence.summary?.normalized_result;
  const statistics = view?.summary?.statistics;
  const parsed = statistics?.parsed_javascript_files;
  const skipped = statistics?.skipped_javascript_files;
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    skipped !== 0
  ) {
    const reason = view?.limitations?.find((item) =>
      item.includes("Owned JavaScript worker"),
    );
    throw new Error(
      `REA coverage is incomplete: parsed ${parsed ?? "unknown"} JavaScript files; skipped ${skipped ?? "unknown"}.${reason ? ` ${reason}` : ""}`,
    );
  }
}

async function verifyTools() {
  try {
    await access(path.join(app, "dist/index.html"));
    const skillsPackage = await readJSON(path.join(skills, "package.json"));
    const reaPackage = await readJSON(path.join(rea, "package.json"));
    if (skillsPackage.name !== "skills" || reaPackage.name !== "rea-agents") {
      throw new Error(
        "SKILLS_ROOT must select the Skills CLI and REA_ROOT must select rea-agents.",
      );
    }
    await mkdir(output, { recursive: true });
    let skillsEntry = path.join(skills, "dist/cli.mjs");
    try {
      await access(skillsEntry);
    } catch {
      skillsEntry = path.join(skills, "src/cli.ts");
    }
    const inventory = await run([skillsEntry, "list", "--json"], repository);
    await writeFile(
      path.join(output, "skills.json"),
      JSON.stringify(inventory, null, 2) + "\n",
    );
    const lock = await readJSON(path.join(repository, "skills-lock.json"));
    const installed = new Set(inventory.map((skill) => skill.name));
    const missing = Object.keys(lock.skills).filter(
      (name) => !installed.has(name),
    );
    if (missing.length)
      throw new Error(`Locked skills are missing: ${missing.join(", ")}`);
    console.log(
      `Skills ${skillsPackage.version}: ${inventory.length} installed project skills; all locked skills found.`,
    );

    // Inspect the shipped frontend, rather than the source repository or live database.
    const evidence = await run(
      [
        path.join(rea, "scripts/rea.mjs"),
        "analyze-javascript-application",
        path.join(app, "dist"),
        "--detail",
        "summary",
        "--evidence_output",
        path.join(output, "rea-evidence"),
        "--analysis-timeout-ms",
        "180000",
        "--max-semantic-nodes",
        "2000",
        "--max-semantic-nodes-per-file",
        "2000",
        "--max-semantic-unknowns",
        "1000",
        "--max-semantic-unknowns-per-file",
        "1000",
        "--json",
      ],
      rea,
    );
    await writeFile(
      path.join(output, "rea-summary.json"),
      JSON.stringify(evidence, null, 2) + "\n",
    );
    console.log(`Reports: ${output}`);
    assertReaCoverage(evidence);
    console.log(
      `REA ${reaPackage.version}: bounded frontend analysis completed. Read its coverage and limitations in the report.`,
    );
  } catch (error) {
    console.error(error.message);
    console.error(
      "See docs/LOCAL_VERIFICATION.md for prerequisites, retained reports and analysis limits.",
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  await verifyTools();
}
