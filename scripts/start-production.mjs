import { spawn } from "node:child_process";

if (!process.env.DATABASE_URL) {
  process.stderr.write("DATABASE_URL is required for production.\n");
  process.exit(1);
}

const processes = [
  spawn(process.execPath, ["apps/server/src/main.mjs"], { stdio: "inherit", env: process.env }),
  spawn(process.execPath, ["scripts/simulate-orders.mjs"], { stdio: "inherit", env: process.env }),
];
let stopping = false;
let exitCode = 0;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  exitCode = code;
  for (const child of processes) if (child.exitCode === null) child.kill("SIGTERM");
  setTimeout(() => process.exit(exitCode), 5000).unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stop());
for (const child of processes) {
  child.once("error", (error) => {
    process.stderr.write(`Production child failed: ${error.message}\n`);
    stop(1);
  });
  child.once("exit", (code, signal) => {
    if (!stopping) {
      process.stderr.write(`Production child exited unexpectedly (${code ?? signal}).\n`);
      stop(1);
    }
    if (processes.every((item) => item.exitCode !== null)) process.exit(exitCode);
  });
}
