import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Mirrors `.github/workflows/verify-monorepo.yml` locally (excluding the remote
 * Codecov upload step, which runs in CI with `CODECOV_TOKEN`).
 *
 * Why this exists:
 * - Lets you catch lint, formatting, typecheck, test, coverage-report, and
 *   build/dry-run issues locally before pushing to GitHub.
 * - Exits non-zero on the first failed step so local runs fail the same way a
 *   CI job fails.
 * - Uses erasable TypeScript so Node can run it directly via type stripping
 *   while `npm run typecheck:scripts` checks it via `scripts/tsconfig.json`.
 *
 * Usage:
 * - `node scripts/local-verify.ts` (sequential lanes, easiest logs to read)
 * - `node scripts/local-verify.ts --parallel` (runs `web` and `worker` concurrently)
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const webDir = path.join(repoRoot, "apps", "web");
const apiDir = path.join(repoRoot, "workers", "theminininja-api");

interface VerifyStep {
	readonly name: string;
	readonly command: string;
	readonly args: readonly string[];
	readonly cwd: string;
}

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const npxCmd = isWin ? "npx.cmd" : "npx";
const cargoCmd = "cargo";

function resolveSpawnTarget(
	command: string,
	args: readonly string[],
): { file: string; spawnArgs: string[] } {
	if (isWin && command.toLowerCase().endsWith(".cmd")) {
		const comSpec = process.env.ComSpec || "cmd.exe";
		return {
			file: comSpec,
			spawnArgs: ["/d", "/s", "/c", command, ...args],
		};
	}

	return {
		file: command,
		spawnArgs: [...args],
	};
}

function runStep(step: VerifyStep): Promise<void> {
	return new Promise((resolve, reject) => {
		console.log(`\n▶ [${step.name}] (${path.relative(repoRoot, step.cwd) || "."})`);
		console.log(`  $ ${step.command} ${step.args.join(" ")}`);

		const { file, spawnArgs } = resolveSpawnTarget(step.command, step.args);

		const child = spawn(file, spawnArgs, {
			cwd: step.cwd,
			stdio: "inherit",
			shell: false,
		});

		child.on("error", (err) => {
			reject(new Error(`Failed to start "${step.name}": ${err.message}`));
		});

		child.on("close", (code) => {
			if (code === 0) {
				resolve();
			} else {
				reject(new Error(`"${step.name}" failed with exit code ${code ?? 1}`));
			}
		});
	});
}

async function runLane(laneName: string, steps: readonly VerifyStep[]): Promise<void> {
	for (const step of steps) {
		await runStep(step);
	}
	console.log(`✔ Lane "${laneName}" passed.`);
}

const webLane: readonly VerifyStep[] = [
	{ name: "Biome static analysis", command: npxCmd, args: ["biome", "check", "."], cwd: webDir },
	{ name: "Prettier Astro formatting", command: npmCmd, args: ["run", "check:astro"], cwd: webDir },
	{ name: "Astro sync", command: npxCmd, args: ["astro", "sync"], cwd: webDir },
	{ name: "Astro check", command: npxCmd, args: ["astro", "check"], cwd: webDir },
	{ name: "Vitest coverage", command: npmCmd, args: ["run", "test:coverage"], cwd: webDir },
	{ name: "Astro build", command: npmCmd, args: ["run", "build"], cwd: webDir },
];

const workerLane: readonly VerifyStep[] = [
	{ name: "cargo fmt --check", command: cargoCmd, args: ["fmt", "--check"], cwd: apiDir },
	{
		name: "cargo clippy",
		command: cargoCmd,
		args: ["clippy", "--all-targets", "--", "-D", "warnings"],
		cwd: apiDir,
	},
	{ name: "cargo audit", command: cargoCmd, args: ["audit"], cwd: apiDir },
	{ name: "cargo test", command: cargoCmd, args: ["test"], cwd: apiDir },
	{
		name: "cargo llvm-cov summary",
		command: cargoCmd,
		args: ["llvm-cov", "--summary-only"],
		cwd: apiDir,
	},
	{
		name: "cargo llvm-cov lcov",
		command: cargoCmd,
		args: ["llvm-cov", "--lcov", "--output-path", "lcov.info"],
		cwd: apiDir,
	},
	{
		name: "Wrangler dry-run",
		command: npxCmd,
		args: ["wrangler", "deploy", "--dry-run"],
		cwd: apiDir,
	},
];

async function main(): Promise<void> {
	const parallel = process.argv.includes("--parallel");
	if (parallel) {
		console.log("Running web and worker verification lanes in parallel...");
		await Promise.all([runLane("web", webLane), runLane("worker", workerLane)]);
	} else {
		console.log("Running web and worker verification lanes sequentially...");
		await runLane("web", webLane);
		await runLane("worker", workerLane);
	}
	console.log("\n✅ Local verification matched shared CI checks.");
}

main().catch((err: unknown) => {
	const msg = err instanceof Error ? err.message : String(err);
	console.error(`\n❌ ${msg}`);
	process.exit(1);
});