# theminininja.dev

[![CI & Release](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml/badge.svg?branch=main)](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml)
[![codecov](https://codecov.io/gh/dennisstine/theminininja.dev/branch/main/graph/badge.svg)](https://codecov.io/gh/dennisstine/theminininja.dev)
[![codecov-web](https://codecov.io/gh/dennisstine/theminininja.dev/graph/badge.svg?branch=main&flag=web)](https://codecov.io/gh/dennisstine/theminininja.dev)
[![codecov-worker](https://codecov.io/gh/dennisstine/theminininja.dev/graph/badge.svg?branch=main&flag=worker)](https://codecov.io/gh/dennisstine/theminininja.dev)
[![GitHub Release](https://img.shields.io/github/v/release/dennisstine/theminininja.dev?include_prereleases)](https://github.com/dennisstine/theminininja.dev/releases)
![Astro](https://img.shields.io/badge/Astro-7-FF5D01)
![Rust](https://img.shields.io/badge/Rust-Worker-DEA584)
![Cloudflare](https://img.shields.io/badge/Edge-Cloudflare-F38020)

Personal site and Cloudflare Workers playground for `theminininja.dev`.

## Repository Layout

```text
theminininja.dev/
├── .github/
│   └── workflows/            # GitHub CI/CD workflows
├── apps/
│   └── web/                  # Astro frontend
├── workers/
│   └── theminininja-api/     # Rust Cloudflare Worker
└── scripts/                  # Workspace automation & type-checking scripts
```

For specific details, see:

- **Frontend UI (`apps/web`)**: Builds into static assets (`dist/`) served via Cloudflare Pages / Workers Static Assets ([README](./apps/web/README.md)).
- **Backend API (`workers/theminininja-api`)**: Handles `/api/*` endpoints (such as `/api/contact`) and outbound notifications ([README](./workers/theminininja-api/README.md)).

## TL;DR

As long as you're using the auto-generated `#.#.#-dev.#` branch and open a pull request into `main` to perform releases, everything should be automated including preparing for the next dev iteration.

The `version` field in the root [`package.json`](./package.json) (the stick of truth) is what is updated by release automation and is the source for [`sync-version.ts`](./scripts/sync-version.ts) which manages version updates for the web project's [`package.json`](./apps/web/package.json) and the worker project's [`Cargo.toml`](./workers/theminininja-api/Cargo.toml) before, during, and after release pull requests are merged.

---

## Automated GitHub Workflows

### Releases

The included [`ci-release.yml`](/.github/workflows/ci-release.yml) does the following on PR merge into `main`:

1. Determines what kind of release is being done by the PR (`milestone` or `release`)
   - If `release`
     - `-dev.#` suffix is removed from the `version` in the root `package.json`
     - `sync-version.ts` applies `package.json`'s version to `/apps/web/package.json` and `/workers/theminininja-api/Cargo.toml`
     - Cloudflare deployment is `enabled` as long as the `CLOUDFLARE_API_TOKEN` secret is available
   - If `milestone`
     - `-dev.#` suffix is left as-is
       = Cloudflare deployment is `disabled`
   - Determines the next development version/branch
     - `premajor`, `preminor`, and `prepatch` (default) are the available options
     - Overridden via label on the PR: `next:major`, `next:minor`, or `next:patch` (default if omitted)
2. Runs `web-verify` and `worker-verify` in parallel
   - `web-verify` runs `Web Lint, Check & Build`
   - `worker-verify` runs `Static Analysis, Test, Coverage & Dry-Run`
   - If any step fails in either `-verify` jobs, the workflow is aborted
3. Creates GitHub Release (for both milestone `-dev.#` and full releases)
4. Performs Cloudflare deployment if a full release as determined in step one

**Note:** Version (and branch name) progression goes like this:

- `1.0.0-dev.0` --> `milestone` release --> `1.0.0-dev.1`
- `1.0.0-dev.1` --> `milestone` release --> `1.0.0-dev.2`
- `1.0.0-dev.2` --> `milestone` release --> `1.0.0-dev.3`
- `1.0.0-dev.3` --> `release` (full) --> `1.0.0` --> build/test/release/deploy --> `1.0.1-dev.0`
- `1.0.1-dev.0` --> `milestone` release --> `1.0.1-dev.1`

This is handled by the workflow.

---

`main` drives and reflects full releases that are deployed to Cloudflare Pages/Workers and is published under a GitHub Release.

Pull Requests to `main` drive the CI/CD process. PRs must be labeled as either `release` or `milestone` (required), and may contain an additional label: `next:major`, `next:minor`, `next:patch` (default). This tells the workflow what kind of version incrementing to do.

### CI and Release Pipeline Diagram

This diagram shows how `plan`, parallel verification (`web-verify` and `worker-verify`), and `release` run in `.github/workflows/ci-release.yml`.

```mermaid
flowchart LR
  Plan["<b>plan</b><br/>typecheck:scripts + resolve-release-intent.ts"]

  subgraph Web["web-verify"]
    W1["Gate: Biome + Prettier astro + astro check"] --> W2["Vitest cov + Codecov"] --> W3["Build -> web-dist"]
  end

  subgraph Worker["worker-verify"]
    R1["Gate: fmt + clippy + audit"] --> R2["llvm-cov + Codecov"] --> R3["wrangler dry-run -> worker-build"]
  end

  Plan --> W1
  Plan --> R1

  Gates{"Both verify jobs passed?"}
  W3 --> Gates
  R3 --> Gates

  Gates -- "No" --> Fail(["Fail"])

  MainGate{"main push or dispatch?"}
  Gates -- "Yes" --> MainGate

  MainGate -- "PR only" --> DonePR(["PR verified"])

  MainGate -- "Yes" --> Kind{"Release Kind?"}

  Kind -- "milestone" --> MilPub["Keep version, sync, zip + SHA256SUMS, gh release"] --> TagMain

  Kind -- "release" --> RelVer["Drop -dev.# + sync"] --> Deploy["Deploy to Cloudflare"] --> RelPub["Zip + SHA256SUMS, gh release"] --> TagMain

  TagMain["Commit & tag version on main"] --> NextBranch["Branch from main, set next version in root package.json, sync + lockfile, commit"]
```

### Project Versioning

`apps/web/package.json` acts as the single source of truth for versions, and `scripts/sync-version.ts` (wired into the `npm version` hook) automatically updates `workers/theminininja-api/Cargo.toml` so both stay in lock-step.

This is intentional... this seemed to be the easiest way to keep things straight in my head, knowing that everything worked together when released as a unified version.

After a release is successful, the next version is applied to the root `package.json`, the version fields in `/apps/web/package.json` and `/workers/theminininja-api/Cargo.toml` are updated again by [sync-version.ts](scripts/sync-version.ts), and a new branch with the next dev version is opened.

#### Note on `milestone` Releases

Branches labeled as `milestone` are built, tested, and released in GitHub as such and are not deployed to Cloudflare.

`milestone` releases are meant to merge into main and iterate to the next `-dev.#` branch/cycle for another feature before doing an actual `release` with deployment.

---

## Local `package.json` Scripts

The root `package.json` includes helper scripts for local development and testing (`npm run ...`).

### Local Development
* **`npm run local:run-all`** (`node scripts/local-run-all.ts`) — Starts local development processes across the workspace
* **`npm run dev:web`** (`npm --prefix apps/web run dev`) — Starts the Astro web dev server
* **`npm run dev:api`** (`npx --prefix workers/theminininja-api wrangler dev`) — Starts the Wrangler dev server for the Rust worker

### Builds & Dry-Runs
* **`npm run build:web`** (`npm --prefix apps/web run build`) — Builds the Astro web application
* **`npm run build:api`** (`npm --prefix workers/theminininja-api exec -- wrangler deploy --dry-run`) — Runs a Wrangler dry-run build for the Rust worker
* **`npm run build:all`** (`npm run build:web && npm run build:api`) — Runs both the web build and worker dry-run sequentially

### Tests & Checks
* **`npm run test:web`** (`npm --prefix apps/web exec -- astro check && npm --prefix apps/web test`) — Runs Astro checks and web tests
* **`npm run test:api`** (`cargo test --manifest-path workers/theminininja-api/Cargo.toml`) — Runs Rust worker unit tests
* **`npm run test:all`** (`npm run test:web && npm run test:api`) — Runs both web and worker test suites sequentially

### Simulating CI/CD Workflow
* **`npm run local:verify`** (`node scripts/local-verify.ts`) — Mirrors CI/CD verification checks locally before pushing

**Note:** When running locally, the UI proxies `/api/contact` to `localhost:7878/api/contact` and traps the outbound emails (logs and creates a temporary file).


### Repository Secrets

The following repository secrets are required for codecov uploads and Cloudflare deployments:

1. `CLOUDFLARE_API_TOKEN`: User API Token (the Cloudflare account holder that owns the domain) for use when deploying to Pages/Workers. Requires:
   - Cloudflare Pages: `Edit`
   - Workers Scripts: `Edit`
2. `CODECOV_TOKEN`: Authenticates with [`codecov.io`](https://app.codecov.io/gh/dennisstine/theminininja.dev) for uploading coverage reports

### Cloudflare Settings

#### WAF

In Cloudflare console (for domain): Security --> Security rules --> Rate limiting rules:

Add a rule (`Rate limit /api`) which limits when the incoming request where `URI Path` == `/api` to `5` requests per `10` seconds. It then blocks for `10` seconds if rate limited before allowing traffic again.

Since Cloudflare only allows `1` for non-`pro` level accounts, using `/api` here to catch `/api/contact/` with potential for expansion later.

#### Email

In Cloudflare console (for domain): Email Service --> Email Sending:

1. Onboard a domain for Email Sending selecting this domain as the `zone`
2. Leave the `subdomain` blank
3. Cloudflare will show you the DNS records being added

This assumes that you have a working email in the selected domain already configured (currently using [purelymail.com](purelymail.com)).

In Cloudflare, add the required `CNAME`, `MX`, and `TXT` records as provided by the mail handler (e.g. `purelymail`).
