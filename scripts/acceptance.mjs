import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const mode = process.argv.includes("--release") ? "release" : "offline";
const evidenceIndex = process.argv.indexOf("--evidence");
const evidencePath = evidenceIndex >= 0 ? process.argv[evidenceIndex + 1] : undefined;
const reportIndex = process.argv.indexOf("--report");
const reportPath = resolve(reportIndex >= 0 ? process.argv[reportIndex + 1] : "scripts/eval/reports/acceptance.json");
const checks = [];

function run(name, command, args) {
  const started = performance.now();
  const windows = process.platform === "win32";
  // The command table above is fixed in source, never assembled from user input.
  const child = spawnSync(windows ? (process.env.ComSpec ?? "cmd.exe") : command,
    windows ? ["/d", "/s", "/c", [command, ...args].join(" ")] : args, {
    cwd: resolve("."),
    encoding: "utf8",
    timeout: 180_000,
    maxBuffer: 2 * 1024 * 1024,
  });
  const passed = child.status === 0 && !child.error;
  checks.push({
    name,
    status: passed ? "pass" : "fail",
    exit_code: child.status,
    duration_ms: Math.round(performance.now() - started),
    detail: passed ? undefined : (child.error?.message ?? child.stderr ?? child.stdout ?? "command failed").slice(-1200),
  });
}

function externalGate(name, condition, detail) {
  checks.push({ name, status: condition ? "pass" : "blocked", detail: condition ? undefined : detail });
}

function loadReport(path) {
  if (typeof path !== "string" || !existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch { return null; }
}

run("catalogue_audit", "python", ["scripts/audit_data.py"]);
run("workspace_check", "pnpm", ["check"]);
run("unit_tests", "pnpm", ["test"]);
run("scorer_sensitivity", "python", ["-m", "unittest", "discover", "-s", "scripts/eval", "-v"]);
run("workspace_build", "pnpm", ["build"]);

if (mode === "release") {
  let evidence;
  if (evidencePath && existsSync(evidencePath)) {
    try { evidence = JSON.parse(readFileSync(evidencePath, "utf8")); }
    catch { evidence = null; }
  }
  const strict = evidence?.strict_evaluation;
  externalGate("strict_official_evaluation",
    strict?.status === "pass" && Number.isInteger(strict.scored_cases) && strict.scored_cases >= 25
      && Number.isInteger(strict.passed_cases) && strict.passed_cases <= strict.scored_cases
      && typeof strict.report_path === "string" && existsSync(strict.report_path),
    "Require a real strict evaluation report with at least 25 scored end-to-end cases.");
  const model = evidence?.model;
  externalGate("live_model_comparison",
    model?.status === "pass" && typeof model.model_id === "string" && model.model_id.length > 0
      && Number.isInteger(model.calls) && model.calls > 0
      && typeof model.report_path === "string" && existsSync(model.report_path),
    "Require measured live model calls and a comparison report.");
  const mcp = evidence?.external_mcp;
  const mcpReport = loadReport(mcp?.report_path);
  externalGate("external_mcp_client",
    mcp?.status === "pass" && mcpReport?.status === "pass"
      && mcpReport.tools === 8 && mcpReport.isolated_identities >= 2
      && mcpReport.checks?.includes("foreign_order_denial"),
    "Require an external MCP client run with an evidence artifact.");
  const deployment = evidence?.deployment;
  const deploymentReport = loadReport(deployment?.report_path);
  const checkedAt = Date.parse(deploymentReport?.checked_at_utc);
  externalGate("live_deployment",
    deployment?.status === "pass" && typeof deployment.web_url === "string"
      && /^https:\/\/[^/]+/.test(deployment.web_url)
      && typeof deployment.mcp_url === "string"
      && /^https:\/\/[^/]+\/mcp\/?$/.test(deployment.mcp_url)
      && deploymentReport?.status === "pass"
      && deploymentReport.origin === new URL(deployment.web_url).origin
      && Number.isFinite(checkedAt) && Date.now() - checkedAt < 24 * 60 * 60 * 1000
      && deploymentReport.checks?.includes("readiness")
      && deploymentReport.checks?.includes("web"),
    "Require verified HTTPS web and MCP URLs with an external smoke report.");
}

const report = {
  schema_version: 1,
  mode,
  generated_at_utc: new Date().toISOString(),
  passed: checks.every((check) => check.status === "pass"),
  checks,
};
mkdirSync(resolve(reportPath, ".."), { recursive: true });
writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
process.stdout.write(JSON.stringify({ mode, passed: report.passed, report: reportPath, checks: checks.map(({ name, status }) => ({ name, status })) }, null, 2) + "\n");
if (!report.passed) process.exitCode = 1;
