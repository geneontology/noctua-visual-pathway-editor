# Design

## Context

Checks available today, all passing locally: `npm run type-check` (`tsc --noEmit`), `npm run lint` (`eslint .`) and `npm run test` (Vitest, about 1400 tests in about 50s). `package-lock.json` is committed, so `npm ci` works.

`npm run build` first runs `rm -rf workbenches/noctua-visual-pathway-editor/public`, then `tsc` and `vite build --mode production`. The output directory comes from `VITE_OUTPUT_PATH` in `.env.production`, falling back to `dist` (`vite.config.ts:12`). Only `.env.example` is committed, so in CI the build goes to `dist/`.

The built `workbenches/` output (minified JS) is committed by hand in "build prod" commits, so the secret scan sees those bundles whenever such a commit is pushed.

## Goals / Non-Goals

**Goals:**
- One workflow that is green on its first run and fails a PR when a core check fails, a secret is committed, or a vulnerable dependency is added.

**Non-Goals:**
- Knip, Prettier, E2E (later steps of #317); licence checks; committing build output; branch protection.

## Decisions

**1. Four jobs: `checks`, `secret-scan`, `dependency-review`, `ci-passed`.**
- `checks` runs `npm ci`, then type-check, lint, unit tests and the build as sequential steps on `ubuntu-latest`.
- `secret-scan` and `dependency-review` run in parallel with it.
- `ci-passed` has `needs:` on the other three and `if: always()`, and fails if any of them failed or was cancelled. A skipped `dependency-review` (on pushes) counts as fine. Branch protection, if added later, requires only `ci-passed`.

**2. Build check runs `npx vite build --mode production`, not `npm run build`.**
Type-check already covers `tsc`, and `npm run build` would delete the committed `workbenches/` output in the runner's checkout for no reason. With no `.env.production`, the output goes to `dist/`, which is thrown away with the runner.

**3. Secret scan: gitleaks binary, pinned and checksum-verified, scanning only the new commits.**
Download gitleaks `8.30.1` (`gitleaks_8.30.1_linux_x64.tar.gz`) and check its sha256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`) before extracting. Check out with `fetch-depth: 0`. Run `gitleaks git --redact --verbose --log-opts="<range>" .`, where the range is the PR's `base.sha..head.sha`, or `before..sha` on a push, or just `sha` when `before` is empty or all zeros.
*Alternative:* `gitleaks/gitleaks-action`. Rejected: it needs a licence key for organisation repos.

**4. `.gitleaks.toml`: default rules plus targeted allowlists only.**
`[extend] useDefault = true`. If a local run over recent history (including a "build prod" commit) reports false positives in the minified `workbenches/` bundles, add an allowlist scoped to that rule and path, never a blanket path exclusion of `workbenches/`.

**5. Dependency review on pull requests only.**
`actions/dependency-review-action` with `fail-on-severity: moderate` and `fail-on-scopes: runtime, development`. No licence settings.

**6. Pinned actions and Dependabot.**
Pin to the same SHAs used elsewhere:
- `actions/checkout` v7.0.1 `3d3c42e5aac5ba805825da76410c181273ba90b1`
- `actions/setup-node` v7.1.0 `949feb2413d6458794dcd2491c4babbbce0c15c1`
- `actions/dependency-review-action` v5.0.1 `bbc44d14a204704ccc493733616cd1e93a0321ec`

`.github/dependabot.yml` updates only the `github-actions` ecosystem, weekly.

**7. Triggers and runtime.**
`pull_request` (types `opened, synchronize, reopened, labeled, unlabeled`, so the `no-spec` label re-runs CI) and `push` on `main` and `dev`. Node from `.nvmrc` (`24`) with npm caching. Workflow-level `permissions: contents: read`. A `concurrency` group per ref cancels superseded runs.

**8. OpenSpec gate on pull requests.**
- A `changes` job (PRs only) runs `dorny/paths-filter` v4.0.3 (`ceb8a2b8f2d89434be7ff52d3de7ec3738c5cc9d`) with two filters: `code: src/**` and `openspec-change: openspec/changes/**`.
- An `openspec-change` job fails when `code` is true, `openspec-change` is false and the PR has no `no-spec` label.
- Only `src/` counts as code, so test-only, CI-only and docs PRs never need the label.
- Both jobs join `ci-passed`'s `needs`; on pushes they're skipped, which counts as fine.

**9. OpenSpec validate in `checks`.**
After `npm ci`, run `npx openspec validate --all --no-interactive` (OpenSpec is a devDependency), so a malformed change or spec fails CI.

## Risks / Trade-offs

- [The production build may need `VITE_*` values that only exist in the gitignored env files] → The first CI run shows it. If it fails, set placeholder values in that step's `env`.
- [gitleaks false positives in minified bundles] → Checked locally before the PR (task 2.2) and allowlisted narrowly.
- [Dependency review needs the repo's dependency graph] → On by default for public repos. If the job errors on that, enable it in repo settings.
- [`npm ci` fails if `package-lock.json` is out of sync] → The first CI run shows it. Regenerate the lock locally, as usual.
