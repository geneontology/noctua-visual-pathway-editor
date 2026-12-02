# Tasks

## 1. Core checks

- [x] 1.1 Add `.nvmrc` containing `24`. Verify that `node --version` locally matches major 24.
- [x] 1.2 Add `.github/workflows/ci.yml` with the triggers, permissions and concurrency from design decision 7, and the `checks` job: pinned checkout and setup-node (`node-version-file: .nvmrc`, `cache: npm`), then `npm ci`, `npm run type-check`, `npm run lint`, `npm run test` and `npx vite build --mode production`. Verify that the YAML parses and that `npm run lint` still passes locally.

## 2. Security checks

- [x] 2.1 Add the `secret-scan` job (design decision 3) and a `.gitleaks.toml` with `[extend] useDefault = true`. Verify that the YAML parses.
- [x] 2.2 Run gitleaks locally over recent history, including at least one "build prod" commit (e.g. `gitleaks git --redact --log-opts="-20" .`). Add narrowly scoped allowlists to `.gitleaks.toml` only for confirmed false positives, and report any real finding to the user before going further. Verify that the local run comes back clean.
- [x] 2.3 Add the `dependency-review` job (design decision 5), pull requests only. Verify that the YAML parses.
- [x] 2.4 Add `.github/dependabot.yml` for `github-actions`, weekly. Verify that the YAML parses.

## 3. Summary job

- [x] 3.1 Add the `ci-passed` job (design decision 1), needing `checks`, `secret-scan` and `dependency-review`. Verify that the YAML parses.

## 4. Verification

- [x] 4.1 Push the branch and open the PR into `main`. Verify that every job passes on the PR, and that `ci-passed` is green. If the build fails on missing `VITE_*` values, add placeholders in that step's `env` and re-run.

## 5. OpenSpec checks

- [x] 5.1 Add the `changes` and `openspec-change` jobs and the `pull_request` types (design decisions 7 and 8), and add both jobs to `ci-passed`'s `needs`. Verify that the YAML parses.
- [x] 5.2 Add the `openspec validate --all --no-interactive` step to `checks` (design decision 9). Verify that it passes locally.
- [x] 5.3 Create the `no-spec` label in the repo. Verify with `gh label list`.
- [ ] 5.4 Push to the PR. Verify that every job, including `openspec-change`, passes and `ci-passed` is green.

## Workflow follow-up

- Tick the "Core checks", "Build check" and "Security checks" boxes on #317 after the PR merges.
- Archive the change after merge.
