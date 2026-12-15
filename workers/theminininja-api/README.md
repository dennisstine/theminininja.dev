# theminininja-api

[![CI & Release](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml/badge.svg?branch=main)](https://github.com/dennisstine/theminininja.dev/actions/workflows/ci-release.yml)
[![codecov-worker](https://codecov.io/gh/dennisstine/theminininja.dev/graph/badge.svg?branch=main&flag=worker)](https://codecov.io/gh/dennisstine/theminininja.dev)
![Rust](https://img.shields.io/badge/Rust-Worker-DEA584)
![Wasm](https://img.shields.io/badge/Target-wasm32--unknown--unknown-654FF0)
![Clippy](https://img.shields.io/badge/Gates-fmt%20%7C%20clippy%20%7C%20audit-00F5D4)

Rust Cloudflare Worker (`workers-rs`) for `theminininja.dev`, handling `POST /api/contact` with honeypot filtering, basic payload validation, and `204 No Content` responses.

## Role in the Monorepo

**Backend API (`workers/theminininja-api`)**: Handles `/api/*` endpoints (such as `/api/contact`) and outbound notifications.

## Prerequisites

Install Rust, the WebAssembly target, and Node.js (for npx wrangler). Docker is optional if you want a local dummy upstream container while testing outbound HTTP requests.

```bash
# 1. Add the WebAssembly target required by Cloudflare Workers
rustup target add wasm32-unknown-unknown

# 2. Verify Rust & Cargo
rustc --version
cargo --version

# 3. Verify Node / npm (for running Wrangler via npx)
node --version
npm --version

# 4. Optional: Verify Docker (only needed for a local dummy upstream container)
docker --version
```

## Setup

1. Change into the Worker directory: `cd workers/theminininja-api`
2. Confirm `Cargo.toml` and `wrangler.toml` both use `name = "theminininja-api"` to match the directory name:
   - `Cargo.toml` -> `name = "theminininja-api"`
   - `wrangler.toml` -> `name = "theminininja-api"`
3. When you add secrets or environment variables (such as an email API key or upstream URL), create a local `.dev.vars` file in `workers/theminininja-api/.dev.vars` for local `wrangler dev` runs:

```ini
# Local development only — do not commit real secrets
CONTACT_TO_EMAIL=you@example.com
CONTACT_FROM_EMAIL=noreply@theminininja.dev
```

## Building

From `workers/theminininja-api`:

```bash
# Dry-run build / bundle check via Wrangler
npx wrangler deploy --dry-run
```

`wrangler.toml [build]` step runs:

```bash
cargo install -q "worker-build@^0.9" && worker-build --release
```

## Testing

### Rust Unit Tests (`cargo test`)

Rust has built-in unit testing via `cargo test`—similar in purpose to JUnit in Java, without needing an external test framework for standard assertions:

- Put unit tests in a `#[cfg(test)] mod tests { ... }` block and annotate test functions with `#[test]`
- Use macros like `assert_eq!`, `assert_ne!`, and `assert!`
- Unlike standard `#[test]` functions, async tests use a test macro (such as `#[tokio::test]` or `#[worker::test]`), and code coverage typically uses external crates/tools such as cargo-llvm-cov or cargo-tarpaulin

Run the unit tests from `workers/theminininja-api`:

```bash
cargo test
```

If linking `worker` on your host OS gives trouble during `cargo test`, run library tests directly:

```bash
cargo test --lib
```

### Rust Unit Tests + Coverage (`cargo llvm-cov`)

From `workers/theminininja-api`, generate reports in whichever format you want:

```bash
cargo test
cargo llvm-cov
# Optional HTML/LCOV report locally:
cargo llvm-cov --html
cargo llvm-cov --lcov --output-path lcov.info
```

```bash
# Terminal summary report
cargo llvm-cov

# HTML report (outputs under target/llvm-cov/html)
cargo llvm-cov --html

# HTML report and open in browser
cargo llvm-cov --html --open

# LCOV file (useful for IDE/editor coverage extensions or CI)
cargo llvm-cov --lcov --output-path lcov.info
```

### Local Worker `(wrangler dev)` + `curl`

Start the local Worker dev server (listens on `http://localhost:8787` by default):

```bash
npx wrangler dev
```

Also by default, it will set `remote` to false, so no emails are actually sent - they will be logged to the terminal instead.

If you want to send emails from local, add `remote = true` to `wrangler.toml` under `[[send_email]]`, and provide `CLOUDFLARE_API_TOKEN` in `.dev.vars`.

Example `.dev.vars` (in `.gitignore`).

```dotenv
# Local development bindings & secrets for `npx wrangler dev` (theminininja-api)
# Do NOT commit real secrets or production API keys to Git.

# Example email delivery config (when you wire up outbound mail in src/lib.rs)
CONTACT_TO_EMAIL="cloudflare-verified@customdomain.com"
CONTACT_FROM_EMAIL="noreply@customdomain.com"

# If wanting to actually send emails from `npx wrangler dev`
# (in combination with the changes to `wrangler.toml` for `remote = true` under `[[send_email]]`)
CLOUDFLARE_API_TOKEN=cfut_000000000000000000000000000000000000000000000000
```


---

#### Trapped Emails

When using `wrangler dev` without a Cloudflare key locally, email contents are logged and are trapped in `workers/theminininja-api/.wrangler/tmp/email/miniflare-...`.

---

#### Test `curl` Commands

In a second terminal, test `POST /api/contact` against the running local Worker:

```bash
# Valid submission -> expects HTTP/1.1 204 No Content
curl -i -X POST http://localhost:8787/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"Jean-Luc Picard","email":"jlpicard@example.com","topic":"hello","message":"Ping from local curl","website":""}'

# Honeypot ("website") filled -> silently dropped, expects HTTP/1.1 204 No Content
curl -i -X POST http://localhost:8787/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"Bot","email":"bot@spam.example","topic":"hello","message":"Buy links","website":"[https://spam.example](https://spam.example)"}'

# Missing or invalid fields -> expects HTTP/1.1 400 Bad Request
curl -i -X POST http://localhost:8787/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"","email":"not-an-email","message":""}'

# Unknown path -> expects HTTP/1.1 404 Not Found
curl -i http://localhost:8787/does-not-exist
```


### API Documentation

To build and launch the API docs (in your default browser), run the following from `workers/theminininja-api`:

```bash
cargo doc --no-deps --open
```