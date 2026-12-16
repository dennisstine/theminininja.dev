# GitHub Workflows

Documentation for the CI/CD and release automation in [`.github/workflows/ci-release.yml`](./ci-release.yml).

## Role in the Monorepo

Acts as the central CI/CD gatekeeper and release orchestrator across the root workspace, `apps/web` (Astro), and `workers/theminininja-api` (Rust Cloudflare Worker).

## Build, Test, Coverage & Quality Gates

| Area             | Local Command (from root)                       | CI Gate (`ci-release.yml`)                                                                    |
| :--------------- | :---------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **Web Build**    | `npm run build:web`                             | `astro sync` + `astro check` + `npm run build` (`web-dist`)                                   |
| **Worker Build** | `npm run build:api`                             | `npx wrangler deploy --dry-run` (`worker-build`)                                              |
| **Web Tests**    | `npm run test:web`                              | Biome check + Vitest unit/UI tests                                                            |
| **Worker Tests** | `npm run test:api`                              | `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `cargo audit` |
| **Coverage**     | `npm run coverage:web` / `npm run coverage:api` | Vitest LCOV (`web`) & `cargo-llvm-cov` LCOV (`worker`) uploaded to Codecov                    |

### Quality Gate Rules

- **Fail-fast verification:** `web-verify` and `worker-verify` run in parallel on PRs, pushes to `main`, and manual dispatches. Any lint, typecheck, test, coverage, or build failure blocks downstream steps.
- **All-or-nothing releases:** Neither `milestone` nor `release` runs tag creation, GitHub Releases, or next `-dev` branch creation unless verification succeeds; `release` also deploys to Cloudflare Pages and Workers when `CLOUDFLARE_API_TOKEN` is set.
- **Codecov flags:** Coverage reports upload separately under `web` (`apps/web/coverage/lcov.info`) and `worker` (`workers/theminininja-api/lcov.info`) so component and project coverage stay clearc.
