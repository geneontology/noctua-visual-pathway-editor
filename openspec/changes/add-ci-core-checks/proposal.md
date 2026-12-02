# Proposal

## Why

The repo has no CI, so a broken type-check, lint error, failing test, broken build, committed secret or vulnerable new dependency is only caught when someone notices by hand (#317). This is step 1 of #317: the core checks, which all pass today, plus security checks, so they guard every PR right away.

## What Changes

- Add a GitHub Actions workflow that runs on pull requests into `main` and `dev`, and on pushes to `main` and `dev`.
- **Checks job:** `npm ci`, then type-check, lint, the unit tests and a production build check.
- **Secret scan job:** gitleaks scans the commits in the pull request, or the commits pushed, and fails on a detected secret. A `.gitleaks.toml` keeps gitleaks' default rules and allowlists only confirmed false positives.
- **Dependency review job (pull requests only):** fails when the pull request adds or updates a dependency with a known vulnerability of moderate severity or higher, in runtime or dev dependencies.
- **OpenSpec gate (pull requests only):** fails when a pull request changes app code under `src/` without touching `openspec/changes/`, unless it has the `no-spec` label (for small fixes). Adding or removing the label re-runs CI. A new `no-spec` label is created in the repo.
- **OpenSpec validate:** the checks job runs `openspec validate --all`, so a broken change or spec file fails CI.
- **`ci-passed` job:** sums up the other jobs, so branch protection only needs to require one check.
- Actions are pinned to commit SHAs, and a `dependabot.yml` keeps those pins current (GitHub Actions only, not npm).
- Pin Node 24 in `.nvmrc` and use it in CI.
- The build check writes to `dist/` in CI and is not committed. The `workbenches/` output stays built and committed by hand, because the Noctua server serves it from a `git pull` and doesn't build.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

_None._ CI is tooling only; app behaviour doesn't change, so the change skips specs.

## Out of scope

- Knip, the Prettier fix and format check, and Playwright E2E: later steps of #317.
- Licence checks on dependencies.
- Failing on vulnerabilities already in the lock file (dependency review only checks what a pull request changes).
- Building or committing `workbenches/` output from CI.
- Branch protection rules (repo settings, not files).

## Impact

- New `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.gitleaks.toml` and `.nvmrc`.
- No app code changes.
