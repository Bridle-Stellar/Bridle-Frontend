# Releasing and Demo Deployments

This document describes how the Bridle Frontend demo site is deployed to GitHub Pages and how versioned releases are tagged.

## Demo Deployments (GitHub Pages)

The demo build is published automatically by [`.github/workflows/deploy-demo.yml`](../.github/workflows/deploy-demo.yml) (**Deploy demo**). It builds the app in demo mode (`npm run build:demo`, which uses sample data with no wallet or backend — see `src/demo/demoMode.ts`) and deploys it to GitHub Pages.

### Prerequisites

In repository settings, GitHub Pages must be configured to deploy from Actions:

- **Settings → Pages → Source:** `GitHub Actions`

### Triggers

The workflow runs on:

1. **Push to `main`** (`on.push.branches: [main]`): every merge or push to `main` automatically rebuilds and redeploys the demo.
2. **Manual dispatch** (`on.workflow_dispatch`): can be triggered on demand from **Actions → Deploy demo → Run workflow**.

### Who Can Trigger Deploys

- **Automatic deploys:** Any maintainer who merges a pull request (or pushes) to `main`.
- **Manual deploys:** Collaborators with **Write** (or higher: Maintain / Admin) repository permissions, via the GitHub Actions UI or `gh workflow run deploy-demo.yml`.
- Deployments target the `github-pages` environment. If environment protection rules or required reviewers are configured on `github-pages`, those approvals are enforced before the deploy job runs.

### What the Workflow Does

1. **Build job (`build`):**
   - Checks out the repository and sets up Node.js 22 with npm caching.
   - Installs dependencies with `npm ci`.
   - Runs `npm run build:demo` with `VITE_BASE_PATH=/${{ github.event.repository.name }}/` so asset paths resolve under the GitHub Pages project subpath.
   - Copies `dist/index.html` to `dist/404.html` so client-side SPA routes work on deep links (GitHub Pages does not support server-side SPA rewrites).
   - Uploads `dist/` using `actions/upload-pages-artifact@v3`.
2. **Deploy job (`deploy`):**
   - Runs after `build` succeeds against the `github-pages` environment.
   - Publishes the artifact with `actions/deploy-pages@v4` using `contents: read`, `pages: write`, and `id-token: write` permissions.
3. **Concurrency:**
   - Uses concurrency group `pages` with `cancel-in-progress: false` so an in-flight deployment finishes cleanly instead of being cancelled mid-deploy.

### Testing the Demo Build Locally

```bash
npm run dev:demo     # local dev server in demo mode
npm run build:demo   # production demo bundle
npm run preview      # preview the built bundle
```

## Version Tags and Releases

Bridle Frontend uses [Semantic Versioning](https://semver.org/) (`vMAJOR.MINOR.PATCH`, for example `v0.1.0`).

### Who Can Cut a Release

Maintainers with **Write** (or higher) access to `Bridle-Stellar/Bridle-Frontend` can push version tags and publish GitHub Releases.

### Release Checklist

1. **Verify `main` is green:** Confirm [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) passes on the target `main` commit (`npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run build`, `npm audit --audit-level=high`, and `npm run test:e2e`).
2. **Bump version (when applicable):** Update `"version"` in `package.json` (and `package-lock.json`) via a pull request merged to `main`.
3. **Create and push an annotated tag** on the release commit on `main`:

   ```bash
   git checkout main
   git pull origin main
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin vX.Y.Z
   ```

4. **Publish a GitHub Release:** Create a release for `vX.Y.Z` in the GitHub UI or with the GitHub CLI:

   ```bash
   gh release create vX.Y.Z --generate-notes
   ```

> **Note:** Pushing a version tag does not trigger any automated publish or deployment workflow. Demo deployments are driven solely by pushes to `main` and manual `workflow_dispatch` runs of `deploy-demo.yml`.
