# `apps/web` — Astro Frontend

[![CI & Release](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml/badge.svg?branch=main)](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml)
[![codecov-web](https://codecov.io/gh/dennisstine/theminininja.dev/graph/badge.svg?branch=main&flag=web)](https://codecov.io/gh/dennisstine/theminininja.dev)
![Astro](https://img.shields.io/badge/Astro-7-FF5D01)
![Biome](https://img.shields.io/badge/Lint-Biome-60A5FA)
![Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18)

Retro 8-bit web app for **`theminininja.dev`**, part of the `theminininja.dev` monorepo alongside the `workers/theminininja-api` Rust Cloudflare Worker.

## Role in the Monorepo

**Frontend UI (`apps/web`)**: Builds into static assets (`dist/`) served via Cloudflare Pages / Workers Static Assets.

## Key Routes & Components

- `src/pages/index.astro` — Retro start screen / hub with route directory and character sheet[cite: 4].
- `src/pages/about.astro` — Origin & loadout (`/about`) with Dev → DevOps arc, field specs, and interactive stack detail modals[cite: 7, 8].
- `src/pages/contact.astro` — Direct comms (`/contact`) wired to the Worker contact API[cite: 4, 5].
- `src/pages/cabinet.astro` — Cartridge cabinet (`/cabinet`) shelf view[cite: 4].
- `src/layouts/BaseLayout.astro` — Shared shell, scanlines/transitions, and `?embed=1` support[cite: 4].
- `src/components/Terminal.astro` — Interactive terminal component and navigation/easter-egg commands[cite: 6, 7].

## Local Development

Prerequisites:

- **Node.js** (`>=22.23.4` LTS) and **npm**[cite: 4, 5]
- VS Code with the official Astro extension (`astro-build.astro-vscode`)[cite: 4]

From `apps/web`:

```bash
npm ci
npm run dev
```
