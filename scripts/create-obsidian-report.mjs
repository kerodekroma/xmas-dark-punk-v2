#!/usr/bin/env node
/**
 * Post-implementation hook/script: write a task report to the Obsidian vault.
 *
 * Usage:
 *   node scripts/create-obsidian-report.mjs <TASK_ID> <INPUT_MD_FILE>
 *   type report.md | node scripts/create-obsidian-report.mjs <TASK_ID> -
 *
 * Env:
 *   OBSIDIAN_VAULT_XDP  Override target folder
 *                       (default: C:\Users\HP\Documents\Obsidian Vault\Projects\XMAS Dark Punk)
 *
 * Example:
 *   npm run report -- T2 ./tmp/T2-report.md
 */
import fs from "node:fs";
import path from "node:path";

const DEFAULT_VAULT =
  process.env.OBSIDIAN_VAULT_XDP ||
  path.join(
    process.env.USERPROFILE || "C:\Users\HP",
    "Documents",
    "Obsidian Vault",
    "Projects",
    "XMAS Dark Punk",
  );

function usage() {
  console.error(
    "Usage: node scripts/create-obsidian-report.mjs <TASK_ID> <INPUT_MD_FILE|->",
  );
  process.exit(2);
}

const [, , taskId, inputArg] = process.argv;
if (!taskId || !inputArg) usage();

const safeTask = taskId.trim().toUpperCase();
if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(safeTask)) {
  console.error(`Invalid task id: ${taskId}`);
  process.exit(2);
}

async function readInput(arg) {
  if (arg !== "-") {
    return fs.readFileSync(path.resolve(arg), "utf8");
  }
  return await new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

const content = await readInput(inputArg);
if (!content.trim()) {
  console.error("Report content is empty; refusing to write.");
  process.exit(1);
}

fs.mkdirSync(DEFAULT_VAULT, { recursive: true });
const outPath = path.join(DEFAULT_VAULT, `${safeTask}-opencode-output.md`);
fs.writeFileSync(outPath, content, "utf8");
console.log(`Wrote report: ${outPath}`);
