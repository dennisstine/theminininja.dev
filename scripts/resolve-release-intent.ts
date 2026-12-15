import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Resolves CI/CD execution and release intent for `ci-release.yml`.
 *
 * Why this exists:
 * - Centralizes event routing (`pull_request`, `push` to `main`, and
 *   `workflow_dispatch`) outside workflow YAML so logic is easier to read,
 *   type-check, and maintain.
 * - Guards against merging or releasing from a version that is behind the
 *   latest `v*` tag reachable from `origin/main` using SemVer precedence.
 * - Maps PR labels (`milestone`, `release`, `next:minor`, `next:major`) and
 *   loop-guard rules (`chore(release):`) into `GITHUB_OUTPUT` values (`should_run`,
 *   `kind`, `bump`).
 *
 * Runtime & TypeScript notes:
 * - Uses erasable TypeScript syntax only so Node can execute it directly via
 *   type stripping (`node scripts/resolve-release-intent.ts`) while
 *   `npm run typecheck:scripts` (`tsc -p scripts/tsconfig.json --noEmit`)
 *   validates types statically.
 *
 * Expected environment variables (set by the `decide` step in `ci-release.yml`):
 * - `EVENT_NAME`: GitHub event name (`pull_request`, `push`, `workflow_dispatch`).
 * - `COMMIT_MSG`: Head commit message for the triggering push event.
 * - `MANUAL_MODE`: Selected `action_mode` input (`milestone` | `release`).
 * - `MANUAL_BUMP`: Selected `next_bump` input (`prepatch` | `preminor` | `premajor`).
 * - `GITHUB_REPOSITORY`: `owner/repo` slug used to query PRs for `GITHUB_SHA`.
 * - `GITHUB_SHA`: Commit SHA on `main` used to look up merged PR labels.
 * - `GH_TOKEN`: Token used by `gh api` when reading PR labels.
 * - `GITHUB_OUTPUT`: Path to GitHub Actions output file (falls back to stdout locally).
 *
 * Outputs written to `GITHUB_OUTPUT`:
 * - `should_run`: `"true"` or `"false"`
 * - `kind`: `"none" | "milestone" | "release"`
 * - `bump`: `"prepatch" | "preminor" | "premajor"`
 */

type ReleaseKind = "none" | "milestone" | "release";
type PrereleaseBump = "prepatch" | "preminor" | "premajor";
type SemverPart = number | string;

interface ParsedSemver {
    major: number;
    minor: number;
    patch: number;
    /** `null` represents a final release (higher precedence than prereleases). */
    prerelease: SemverPart[] | null;
}

interface PackageVersionFile {
    version?: unknown;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

/**
 * Parses a SemVer string (`MAJOR.MINOR.PATCH` with optional `-prerelease`)
 * into numeric core components and typed prerelease identifiers.
 */
function parseSemver(raw: string): ParsedSemver {
    const [core, pre] = raw.trim().split("-", 2);
    const [majorStr, minorStr, patchStr] = core.split(".");
    const major = Number(majorStr);
    const minor = Number(minorStr);
    const patch = Number(patchStr);

    // Convert numeric prerelease parts (e.g., `dev.10` -> `10`) so numeric
    // precedence (`10 > 2`) is used instead of lexicographical string order.
    const prerelease: SemverPart[] | null = pre
        ? pre.split(".").map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment))
        : null;

    return { major, minor, patch, prerelease };
}

/**
 * Compares two SemVer values according to SemVer precedence rules:
 * - Returns `< 0` if `a < b`, `0` if equal, and `> 0` if `a > b`.
 * - Final versions (`1.0.0`) rank higher than prereleases (`1.0.0-dev.4`).
 */
function compareSemver(a: ParsedSemver, b: ParsedSemver): number {
    if (a.major !== b.major) return a.major - b.major;
    if (a.minor !== b.minor) return a.minor - b.minor;
    if (a.patch !== b.patch) return a.patch - b.patch;

    if (!a.prerelease && !b.prerelease) return 0;
    if (!a.prerelease) return 1;
    if (!b.prerelease) return -1;

    const maxLen = Math.max(a.prerelease.length, b.prerelease.length);
    for (let i = 0; i < maxLen; i++) {
        const left = a.prerelease[i];
        const right = b.prerelease[i];
        if (left === undefined) return -1;
        if (right === undefined) return 1;

        if (typeof left === "number" && typeof right === "number") {
            if (left !== right) return left - right;
        } else {
            const sLeft = String(left);
            const sRight = String(right);
            if (sLeft !== sRight) return sLeft < sRight ? -1 : 1;
        }
    }

    return 0;
}

/**
 * Appends a `key=value` output to `GITHUB_OUTPUT`, or logs to stdout locally.
 */
function setOutput(name: string, value: string): void {
    const outputPath = process.env.GITHUB_OUTPUT;
    if (outputPath) {
        fs.appendFileSync(outputPath, `${name}=${value}\n`, "utf8");
    } else {
        console.log(`${name}=${value}`);
    }
}

/**
 * Emits all downstream outputs expected by `ci-release.yml`.
 */
function writeOutputs(shouldRun: boolean, kind: ReleaseKind, bump: PrereleaseBump): void {
    setOutput("should_run", shouldRun ? "true" : "false");
    setOutput("kind", kind);
    setOutput("bump", bump);
}

/**
 * Reads and validates the canonical SemVer string from the root `package.json`.
 */
function readCurrentVersion(): string {
    const pkgPath = path.join(repoRoot, "package.json");
    const parsed = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as PackageVersionFile;
    const version = typeof parsed.version === "string" ? parsed.version.trim() : "";
    if (!version) {
        throw new Error(`Missing or invalid "version" in ${pkgPath}`);
    }
    return version;
}

/**
 * Returns the highest `v*` tag merged into `origin/main`, or `""` if none exist.
 */
function getLatestMainTag(): string {
    try {
        const out = execFileSync(
            "git",
            ["tag", "-l", "v*", "--merged", "origin/main", "--sort=-version:refname"],
            { cwd: repoRoot, encoding: "utf8" },
        );
        return (
            out
                .split(/\r?\n/)
                .map((line) => line.trim())
                .find((line) => line.length > 0) ?? ""
        );
    } catch {
        return "";
    }
}

/**
 * Fetches label names from the PR associated with `GITHUB_SHA`, if any.
 */
function getPrLabels(): Set<string> {
    const repo = process.env.GITHUB_REPOSITORY ?? "";
    const sha = process.env.GITHUB_SHA ?? "";
    if (!repo || !sha) {
        return new Set();
    }

    try {
        const raw = execFileSync(
            "gh",
            ["api", `repos/${repo}/commits/${sha}/pulls`, "--jq", ".[0].labels[].name"],
            { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
        );
        return new Set(
            raw
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter((line) => line.length > 0),
        );
    } catch {
        return new Set();
    }
}

/**
 * Validates the manual `next_bump` workflow input with a safe `prepatch` fallback.
 */
function parseManualBump(raw: string | undefined): PrereleaseBump {
    if (raw === "preminor" || raw === "premajor" || raw === "prepatch") {
        return raw;
    }
    return "prepatch";
}

/**
 * Validates the manual `action_mode` workflow input with a safe `milestone` fallback.
 */
function parseManualMode(raw: string | undefined): ReleaseKind {
    if (raw === "release" || raw === "milestone") {
        return raw;
    }
    return "milestone";
}

function main(): void {
    // Fetch remote tags so SemVer precedence reflects tags pushed to `origin/main`.
    execFileSync("git", ["fetch", "origin", "--tags", "--force"], {
        cwd: repoRoot,
        stdio: "inherit",
    });

    const currentVersion = readCurrentVersion();
    const latestTag = getLatestMainTag();
    const latestVersion = latestTag.replace(/^v/, "");

    if (latestVersion && compareSemver(parseSemver(currentVersion), parseSemver(latestVersion)) < 0) {
        console.error(
            `::error::Version ${currentVersion} is behind latest main tag ${latestTag}.`,
        );
        process.exit(1);
    }

    const eventName = process.env.EVENT_NAME ?? "";
    const commitMsg = process.env.COMMIT_MSG ?? "";

    // Pull requests always verify builds/tests/gates without publishing releases.
    if (eventName === "pull_request") {
        writeOutputs(true, "none", "prepatch");
        return;
    }

    // Manual dispatch uses explicit workflow inputs (`milestone` by default).
    if (eventName === "workflow_dispatch") {
        writeOutputs(
            true,
            parseManualMode(process.env.MANUAL_MODE),
            parseManualBump(process.env.MANUAL_BUMP),
        );
        return;
    }

    // Skip automated release commits on `main` to prevent self-triggering loops.
    if (commitMsg.startsWith("chore(release):")) {
        writeOutputs(false, "none", "prepatch");
        return;
    }

    // On `push` to `main`, only run release automation when the merged PR carries
    // `milestone` or `release`.
    const labels = getPrLabels();
    let kind: ReleaseKind = "none";
    let shouldRun = false;

    if (labels.has("milestone")) {
        kind = "milestone";
        shouldRun = true;
    } else if (labels.has("release")) {
        kind = "release";
        shouldRun = true;
    }

    let bump: PrereleaseBump = "prepatch";
    if (labels.has("next:major")) {
        bump = "premajor";
    } else if (labels.has("next:minor")) {
        bump = "preminor";
    }

    writeOutputs(shouldRun, kind, bump);
}

main();