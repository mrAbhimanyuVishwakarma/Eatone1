# Local verification with Skills and REA

These are development tools, not storefront runtime dependencies. The workspace uses three sibling checkouts:

```text
D:/Projects/Eatone1
D:/Projects/skills      Skills CLI
D:/Projects/rea         REA
```

Use Node 26.12.1 or newer for this combination of checkouts. Eatone1 itself requires Node 22.13 or newer. PowerShell users can call `npm.cmd` when execution policy blocks `npm.ps1`.

## Verify the application

From `Eatone1/eat-one`:

```powershell
npm.cmd ci
npm.cmd run verify
```

This runs API and catalog regression tests, builds the frontend, then runs desktop/mobile smoke checks and a full test-purchase journey. The browser checks create temporary SQLite databases, start their own servers on ports 3100/3101, use test payments, and clean up afterward. They do not read `.env` or connect to production PostgreSQL. Leave those ports free. Screenshots go into ignored `test-results/`.

Install Chrome, Edge or Chromium beforehand. Standard installations are detected; for another executable:

```powershell
$env:CHROME_PATH = 'C:/path/to/chrome.exe'
npm.cmd run test:browser
```

Build first when running the browser checks separately.

## Verify the supplied tools

Prepare the Skills checkout once using its pinned package manager:

```powershell
Set-Location D:/Projects/skills
corepack pnpm install --frozen-lockfile --ignore-scripts
```

If Corepack is unavailable, `npm.cmd install --ignore-scripts --package-lock=false --no-audit --no-fund` also prepares dependencies for running the source CLI. This fallback does not use the pnpm lockfile; prefer the pinned pnpm workflow for reproducible tool development.

Prepare REA using its documented workflow:

```powershell
Set-Location D:/Projects/rea
npm.cmd ci
npm.cmd run build:cached
```

The supplied REA checkout's build helper uses `stripTypeScriptTypes({mode:'transform'})`, which fails on this machine's Node 26.13.0. A successful alternative is the same compile/record/bundle sequence using the installed TypeScript compiler directly:

```powershell
node node_modules/typescript/lib/tsc.js -p tsconfig.build.json
node scripts/record-catalog-digests.mjs
node scripts/record-mcp-catalog.mjs
node scripts/bundle-runtime.mjs
```

REA source checkouts on Windows also need their matching published native addon. Follow `D:/Projects/rea/native/windows/README.md`, section **Restore the artifact in a source checkout**. Restore only the addon and manifest for the exact checkout version; the REA loader validates their version, architecture and digest. No Ghidra or other native analysis engine is required for the JavaScript artifact check.

Then, from `Eatone1/eat-one`:

```powershell
npm.cmd run verify:tools
```

The command runs the local Skills CLI to inventory installed project skills and check that every name in `skills-lock.json` is present. It runs the local REA CLI against all JavaScript/HTML sources in `eat-one/dist`, retaining the complete returned evidence and a summary under a unique ignored `test-results/tools/<timestamp>/` directory. Semantic retention is bounded to 2,000 nodes and 1,000 unknown records; omissions remain explicit in the evidence. Both the default larger semantic budget and this reduced budget exceeded a 60-second per-source deadline on this bundled React application, so the command allows 180 seconds per source and 420 seconds for CLI execution and cleanup. Temporary REA work stays in the report directory so Windows workers do not need access to a different user's temporary profile.

Inspect the summary's coverage and limitations: static analysis alone cannot verify live payment, login-provider or shipping behavior. Missing tools, failed analyses, and reports with skipped JavaScript files produce a nonzero exit code, never a success claim. REA can return exit code zero with partial evidence; the wrapper checks the report's actual parsed/skipped counts as well.

For different checkout locations, set `SKILLS_ROOT` and `REA_ROOT` to absolute paths before running the command. Tool setup does not register an MCP server or change global agent settings.

## Catalog setup and deployment

`npm.cmd run build` only compiles the frontend; it never imports the database module or seeds a database. To initialize catalog data explicitly:

```powershell
npm.cmd run seed:catalog
```

This command reads `.env` and uses the selected `DATABASE_URL` or local SQLite database. Review that selection before running it. All missing products are inserted in one transaction. Existing products and store settings are preserved, including sold-out stock, edited prices and archived products. Edit existing catalog entries through the owner dashboard.

External production configuration and owner approvals remain tracked in [the launch plan](PENDING_WORK_AND_LAUNCH_PLAN.md). Passing local checks does not complete those launch tasks.

## Application validation recorded on 4 November 2026

| Check | Observed result |
| --- | --- |
| `npm.cmd run verify` | Passed: four API/catalog tests, production build, desktop/mobile smoke checks, and the admin-to-customer test-purchase journey. |
| Build with an unreachable `DATABASE_URL` | Passed without a database connection or catalog import. |
| Catalog repeat import | Preserved every existing product row, zero stock, owner edits, archive state, IDs and edited settings; added only a missing product. |
| Catalog insertion failure | Rolled back all product inserts. |
| Local Skills 1.7.6 | Found all nine project skills named in the lockfile. |
| Local REA 6.8.0 | Incomplete: inventoried two relevant files (301,631 bytes), but skipped the JavaScript bundle after exhausting its 1,024 MiB worker heap. Earlier attempts hit a 60-second per-source deadline. |
| Diff whitespace checks | Passed. |

The production database, payment gateway, email, external identity providers and deployment were not exercised by these local checks. No tool source files or global agent configuration were changed; Skills dependencies, REA compiled output and its matching Windows addon were prepared locally.

The retained REA report is `test-results/tools/2026-11-04T16-27-55-588Z/rea-summary.json`, with the complete returned evidence alongside it in `rea-evidence`. Its JavaScript parse count is zero; it does not verify the bundle's code. The wrapper's coverage check was exercised against this actual report and rejects it. A full REA analysis remains unavailable under the recorded resource budget; this does not change the passing application test results.
