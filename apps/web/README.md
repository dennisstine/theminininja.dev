# theminininja.dev (web)

**Created using Astro Starter Kit: Minimal**

```sh
npm create astro@latest -- --template minimal
```



## 🚀 Project Structure

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where Astro components are placed.

Any static assets, like images, are in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project (`apps/web` directory inside the main repo), from a terminal:

### Development Commands

| Goal | Command |
| :--- | :--- |
| **Install dependencies** | `npm install` |
| **Start local dev server** (`localhost:4321`) | `npm run dev` |
| **Build production site** to `./dist/` | `npm run build` |
| **Preview build locally** before deploying | `npm run preview` |
| **Run Astro CLI commands** (e.g., `astro add`, `astro check`) | `npm run astro ...` |
| **Get help** using the Astro CLI | `npm run astro -- --help` |

### Linting and Updating Commands

| Goal | Command |
| :--- | :--- |
| **Lint & format project files** using Biome | `npx @biomejs/biome check --write .` |
| **Update dependencies** (`package.json`, `node_modules`, and lockfile) | `npx npm-check-updates -u && npm install` |



### Version Bumping Commands

| Goal | Command | Example (`1.0.0` → ...) |
| :--- | :--- | :--- |
| **Start a major pre-release** (redesign / overhaul) | `npm version premajor --preid=dev` | `2.0.0-dev.0` |
| **Start a minor pre-release** (new page / feature) | `npm version preminor --preid=dev` | `1.1.0-dev.0` |
| **Start a patch pre-release** (fix / small tweak) | `npm version prepatch --preid=dev` | `1.0.1-dev.0` |
| **Increment an active pre-release** | `npm version prerelease` | `1.1.0-dev.0` → `1.1.0-dev.1` |
| **Promote to final major release** | `npm version major` | `2.0.0-dev.1` → `2.0.0` |
| **Promote to final minor release** | `npm version minor` | `1.1.0-dev.1` → `1.1.0` |
| **Promote to final patch release** | `npm version patch` | `1.0.1-dev.1` → `1.0.1` |

### Release Workflow

1. **Bump the version** using one of the commands above (this updates `package.json`, creates a version commit, and tags it automatically).
2. **Push the commit and tag** to GitHub:
   ```bash
   git push --follow-tags
   ```
3. **Create a GitHub Release** from the pushed tag (check **Set as a pre-release** if the tag includes `-dev.X`).

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
