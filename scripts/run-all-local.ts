import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Starts local development servers for both the Astro frontend (`apps/web`)
 * and the Rust Cloudflare Worker (`workers/theminininja-api`) from a single
 * command.
 *
 * Why this exists:
 * - Lets you test the UI and Worker together locally (`npm run run:all` or
 *   `node scripts/run-all-local.ts`) without opening separate shells or leaving
 *   stray child processes running when you stop.
 * - Uses erasable TypeScript so Node can run it directly via type stripping
 *   while `npm run typecheck:scripts` checks it via `scripts/tsconfig.json`.
 *
 * Processes started:
 * - `web`: Runs `npm run dev` in `apps/web` (typically `http://localhost:4321`).
 * - `api`: Runs `npx wrangler dev` in `workers/theminininja-api` (typically
 *   `http://localhost:8787`, using local Miniflare simulation and `.dev.vars`).
 *
 * Shutdown behavior:
 * - Forwards `SIGINT` (`Ctrl+C`) and `SIGTERM` to child processes, and if
 *   either child exits unexpectedly on its own, tears down the remaining process
 *   and exits with that child's exit code.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const SHUTDOWN_GRACE_MS = 2000;

interface DevProcessSpec {
  readonly name: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
}

const PROCESSES: readonly DevProcessSpec[] = [
  {
    name: "web",
    command: "npm",
    args: ["run", "dev"],
    cwd: path.join(repoRoot, "apps/web"),
  },
  {
    name: "api",
    command: "npx",
    args: ["wrangler", "dev"],
    cwd: path.join(repoRoot, "workers/theminininja-api"),
  },
];

const children: ChildProcess[] = [];
let isShuttingDown = false;

/**
 * Gracefully stops all spawned child processes, escalating to `SIGKILL` if any
 * process does not exit within `SHUTDOWN_GRACE_MS`.
 */
function shutdownAll(exitCode = 0): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  for (const child of children) {
    if (!child.killed && child.exitCode === null) {
      child.kill("SIGTERM");
    }
  }

  const forceKillTimer = setTimeout(() => {
    for (const child of children) {
      if (!child.killed && child.exitCode === null) {
        child.kill("SIGKILL");
      }
    }
    process.exit(exitCode);
  }, SHUTDOWN_GRACE_MS);

  // Allow Node to exit early if all children finish before the grace period.
  forceKillTimer.unref();
}

function startProcesses(): void {
  for (const spec of PROCESSES) {
    // On Windows, `shell: true` allows `.cmd` shims like `npm` and `npx` to resolve.
    const child = spawn(spec.command, [...spec.args], {
      cwd: spec.cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    child.on("error", (err) => {
      console.error(`[run-all-local] Failed to start "${spec.name}":`, err);
      shutdownAll(1);
    });

    child.on("exit", (code, signal) => {
      if (isShuttingDown) {
        return;
      }
      const statusText = signal ? `signal ${signal}` : `code ${code ?? 0}`;
      console.log(`[run-all-local] "${spec.name}" exited (${statusText}); stopping remaining processes.`);
      shutdownAll(code ?? 1);
    });

    children.push(child);
  }
}

process.on("SIGINT", () => shutdownAll(0));
process.on("SIGTERM", () => shutdownAll(0));

startProcesses();