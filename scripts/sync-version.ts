import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Synchronizes the canonical SemVer string from the root `package.json` into:
 * - `apps/web/package.json`
 * - `workers/theminininja-api/Cargo.toml` (`[package] version`)
 *
 * Designed to run automatically via the root `package.json` `"version"` lifecycle
 * hook (`"version": "node scripts/sync-version.ts"`) whenever `npm version` is
 * invoked at the repository root, or directly via `node scripts/sync-version.ts`.
 *
 * Uses erasable TypeScript syntax only so Node.js executes it directly via type
 * stripping while `npm run typecheck:scripts` validates types statically.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const rootPkgPath = path.join(repoRoot, "package.json");
const webPkgPath = path.join(repoRoot, "apps", "web", "package.json");
const cargoTomlPath = path.join(repoRoot, "workers", "theminininja-api", "Cargo.toml");

interface PackageJson {
    version?: unknown;
    [key: string]: unknown;
}

function readRootVersion(filePath: string): string {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as PackageJson;
    const version = typeof parsed.version === "string" ? parsed.version.trim() : "";

    if (!version) {
        throw new Error(`Missing or invalid "version" in ${filePath}`);
    }

    return version;
}

function syncWebPackageVersion(filePath: string, version: string): void {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as PackageJson;
    parsed.version = version;
    fs.writeFileSync(filePath, `${JSON.stringify(parsed, null, "\t")}\n`, "utf8");
}

function syncCargoVersion(tomlPath: string, version: string): void {
    const original = fs.readFileSync(tomlPath, "utf8");
    const updated = original.replace(
        /(^\[package\][\s\S]*?^version\s*=\s*")[^"]+(")/m,
        `$1${version}$2`,
    );

    if (updated === original && !/^\[package\][\s\S]*?^version\s*=\s*"[^"]+"/m.test(original)) {
        throw new Error(`Unable to locate [package] version in ${tomlPath}`);
    }

    fs.writeFileSync(tomlPath, updated, "utf8");
}

const version = readRootVersion(rootPkgPath);
syncWebPackageVersion(webPkgPath, version);
syncCargoVersion(cargoTomlPath, version);

console.log(
    `Synced version ${version} -> apps/web/package.json & workers/theminininja-api/Cargo.toml`,
);