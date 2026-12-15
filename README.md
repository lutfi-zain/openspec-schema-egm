# OpenSpec × Elephant-Goldfish Model

<p align="center">
  <a href="https://github.com/lutfi-zain/openspec-schema-egm"><img src="assets/readme-header.svg" width="680" alt="OpenSpec × Elephant-Goldfish Model"></a>
</p>

OpenSpec checks that `review.md` exists. This project checks what it records before you turn a design into implementation tasks. The author (Elephant) plans with project context. Fresh reviewers (Goldfish) challenge the plan, and a human decides whether to approve it.

These instructions target `openspec-schema-egm@2.0.0`. See the [webhook example](https://github.com/lutfi-zain/openspec-schema-egm/tree/main/examples/webhook-delivery) and [research and review decisions](RESEARCH.md).

## Quick start

Choose [a new project](#a-new-project) or [an existing project](#an-existing-project-brownfield). Run the commands in your terminal, in the project you want to build. You don't need to clone this repository.

### Install the tools once

You need Git, Node.js 22.20 or newer, npm, and a coding agent that can run commands and start independent read-only reviewers. OpenSpec manages planning files. The EGM CLI checks review evidence. Installing the CLIs alone does **not** configure your project.

```bash
git --version
node --version
npm install --global @fission-ai/openspec@2.4.1 openspec-schema-egm@2.0.0
openspec --version
openspec-schema-egm --version
```

Expect `2.4.1` and `2.0.0`, respectively. If your team pins another OpenSpec version, check [compatibility](#setup) before upgrading. Everyone using presets, including CI, needs OpenSpec 2.4+. If you can't upgrade, use [standalone Full](#install-standalone-full-instead).

### A new project

This example starts an empty Git repository. OpenSpec sets up planning and agent skills; it does not create application code. Replace `codex` with your agent's ID, such as `claude` or `oh-my-pi`. Run `openspec init --help` for the list.

```bash
mkdir webhook-demo
cd webhook-demo
git init
openspec init --scope project --tools codex
```

Continue to [connect EGM](#connect-egm).

### An existing project (brownfield)

Open the existing repository root, not a new folder. Start with a clean working tree so later scope checks don't include unrelated edits.

```bash
git status --short
git switch -c setup-egm
```

If `git status` printed files, save that work separately before continuing.

- **No `openspec/` yet?** Run `openspec init --scope project --tools codex` with your agent's ID. Keep your current code, tests and build tools.
- **Already using OpenSpec?** Keep `openspec/config.yaml`, `openspec/specs/` and active changes. Run `openspec list` and `openspec list --specs`. If you upgraded the CLI, inspect `openspec update --dry-run` before running `openspec update`. If `egm` is already linked, skip the next `preset add` command.

Pick one small change. Run the project's existing tests first. Ask the agent to inspect the relevant code, tests and living specs, describe current behavior, and propose only the difference. Reuse existing capability paths. You don't need to document the whole application first.

### Connect EGM

Review the [Full](https://github.com/lutfi-zain/openspec-schema-egm/blob/v2.0.0/presets/egm.yaml) and [Lite](https://github.com/lutfi-zain/openspec-schema-egm/blob/v2.0.0/presets/egm-lite.yaml) instructions before linking. The first linked preset becomes the default for **new** changes. Existing changes keep their workflow. If you need to preserve a project's default, use [standalone Full](#install-standalone-full-instead) instead.

```bash
openspec preset add egm egm-lite https://github.com/lutfi-zain/openspec-schema-egm
openspec instructions create --preset egm --json
git status --short
```

Check that the JSON names preset `egm`, includes lifecycle actions and has no `lifecycleError`. Review the pinned `sha` in `openspec/config.yaml` and the generated skill files. **Commit setup before planning**, including in a brand-new repository: the verifier needs a real Git commit as its starting point.

```bash
git add openspec/config.yaml
git diff --cached
git status --short
```

Stage the generated skill files you reviewed with `git add <path>` (replace `<path>` with the actual path shown by Git). Once only the intended setup files are staged:

```bash
git commit -m "Configure OpenSpec and EGM"
git rev-parse HEAD
git status --short
```

Expect a commit ID and no pending files. Restart your coding agent so it sees the new skills.

## Start with the OpenSpec router

Send this to your coding agent, **not your shell**. In Codex use `$openspec` instead of `/openspec`. For an existing service, replace the example feature and change name throughout with your own.

```text
/openspec Propose add-webhook-delivery with --preset egm. Send an event to a
webhook and retry once on HTTP 503. Check existing behavior and tests first.
Review the design in fresh sessions. Show me the findings and reviewDigest.
Stop before tasks or application code.
```

Check progress in your terminal with `openspec status --change add-webhook-delivery`. Look for `Preset: egm`. Tasks stay blocked until `review.md` exists. If fresh reviewers aren't available, stop rather than accepting self-review. Read the findings and [approve the exact review record](#2-review-approve-then-generate-tasks) before asking the agent to implement it. Ask separately to archive after you inspect the result:

```text
/openspec Verify my approval for add-webhook-delivery, generate the reviewed tasks,
apply them and get an independent drift review. Stop before archive.
```

```text
/openspec Check add-webhook-delivery for archive. If the checks pass, sync the
deltas and archive it. Report the resulting spec changes and archive path.
```

| Choose one | Use for | Review required |
| --- | --- | --- |
| `--preset egm` (Full) | Features, migrations, public APIs, authentication, financial logic, irreversible work or uncertain risk | Five stages, ten lenses, two consecutive clean rounds |
| `--preset egm-lite` | Explicitly chosen small, low-risk fixes or bounded refactors | One focused independent reviewer, one clean final round |
| `--schema egm` | Standalone Full, **bypassing presets** | Same Full evidence, manual checkpoints |

Both modes require a reviewed plan, human approval, tracked tasks and independent delivery review. Full always requires spec deltas. Lite can omit them **only for unchanged behavior**: set `skip_specs: true` in the change's `.openspec.yaml` before review and leave no files under its `specs/`. Otherwise write deltas. If risk grows, switch to Full and review again.

## Setup

The [quick start](#quick-start) uses a project-local `openspec/` directory and Git-hosted presets. The alternatives below are for older clients, offline work or developing this schema.

| OpenSpec version | Workflow |
| --- | --- |
| 1.16.1, 2.0.0 | Standalone schema and manual checks |
| 2.2.x | Standalone with `/openspec` routing |
| 2.3.0 | Standalone; project lifecycle actions available |
| 2.4.1 (recommended) | Standalone or native Full and Lite presets introduced in 2.4 |

Before linking presets, upgrade **everyone**, including agents and CI, to 2.4 or later. Older clients can silently ignore preset links.

### Install the verifier for either workflow

Follow [Install the tools once](#install-the-tools-once) for npm. Alternatively, from a trusted checkout of this revision:

```bash
npm pack && npm install --global ./openspec-schema-egm-2.0.0.tgz
```

Use that installation on `PATH`. Check the executable's origin first: old installers can interpret even `--version` as an install. Before running any commands below, require `openspec-schema-egm --version` to print exactly `2.0.0`. Stop on missing tools, mismatch or any error. Never let `npx` fetch a verifier on demand.

### Link local presets (OpenSpec 2.4+)

Read [Full](presets/egm.yaml) and [Lite](presets/egm-lite.yaml) before linking. From the target project root, assuming this checkout is a sibling:

```bash
openspec preset add egm egm-lite ../openspec-schema-egm
openspec instructions create --preset egm --json
```

Local links track live edits and require the same directory layout. For a shared team setup, use the [Git URL](#connect-egm) instead.

### Install standalone Full instead

Run `openspec-schema-egm` in the target project to copy [the schema](schemas/egm/) into `openspec/schemas/egm`, or `openspec-schema-egm -g` for all projects on this machine. The shell alternative is `bash install.sh` **from this checkout** for a global schema install. A project copy takes precedence over a global one. A skipped validation is not a pass.

```bash
openspec schema which egm
openspec schema validate egm
openspec new change add-webhook-delivery --schema egm
```

## Run the checkpoints manually

Use these steps for standalone changes or to supervise the router. Work from the Git root with an active `openspec/changes/<kebab-name>/` directory. If the router hasn't created the preset change, use `openspec new change add-webhook-delivery --preset egm` instead of the standalone creation command.

[Lifecycle actions](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/docs-lab/customize/lifecycle-actions.md) are instructions to the agent. Direct creation and archive commands do not run them. Check `openspec instructions` JSON for `lifecycleError` or missing expected preset actions even on exit 0. Stop on either. Check for overlapping work and confirm the coordinator can execute commands and dispatch fresh reviewers with read-only access to designated inputs. Read-only access alone does not isolate context.

### 1. Plan and fingerprint

```bash
change=add-webhook-delivery
openspec status --change "$change"
openspec instructions proposal --change "$change"
```

Follow the instructions to write `proposal.md`, then request `specs` and `design` the same way. Write deltas under `specs/<capability>/spec.md`. In [design.md](schemas/egm/templates/design.md), include one `egm-plan` JSON fence with `base` (the full pre-work commit from `git rev-parse HEAD`), `files` (exact repo-relative paths, including tests, no globs or `openspec/`) and `tasks` (ordered strings such as `1.1 Implement retries; verify: node --test test/retry.js`).

```bash
openspec-schema-egm fingerprint "$change" --json
openspec instructions review --change "$change"
```

Use `digest` for the round. It binds the change name and the exact paths and contents of `.openspec.yaml`, proposal, design and all nested delta specs. Recompute it after edits. Use regular files, not symlinks.

### 2. Review, approve, then generate tasks

Follow the [review template](schemas/egm/templates/review.md). Write one `egm-review` JSON fence in `review.md` without approval. Record each isolated reviewer's attempt and evidence, all findings and their resolutions. Retry a failed reviewer once, then stop if still incomplete. Count blockers and majors **before fixes**. Resolve every finding and obtain the required clean rounds on the current digest. Stop for a human on churn or five unsuccessful rounds. A human can restart review, not waive it.

```bash
openspec-schema-egm fingerprint "$change" --json
```

Give the human the report and `reviewDigest` from this second fingerprint. It hashes the JSON record without `approval`, preserving field order. Only after an explicit decision, add `approval` with `decision: approved`, `by`, `at` (UTC timestamp), `reference` and that `reviewDigest` in the JSON. Changes to the reviewed record require fresh approval. Both hashes are 64 lowercase hex digits.

```bash
openspec-schema-egm verify "$change" --phase review
openspec instructions tasks --change "$change"
```

Only after success, copy every plan task to `tasks.md` in order as `- [ ] <exact task string>`. Add no other checkboxes.

### 3. Apply and compare

```bash
openspec-schema-egm verify "$change" --phase apply
openspec instructions apply --change "$change" --json
```

`apply` is the verifier's default phase. It adds task parity and Git scope checks. The instructions command prints guidance; you or your agent implement the tasks. Check each `[x]` only after its criterion passes. Have a fresh reviewer compare the final diff with the approved design, specs and scenarios, including unchanged behavior for a spec skip. Record `drift.json` beside `tasks.md` with `reviewDigest`, `reviewer`, `isolated: true`, `verdict: pass`, specific `evidence` and `checks` mapping every task ID to its actual passing result. Repeat after implementation changes.

### 4. Verify in CI before archive

Run independently on the intended revision while the change is still active. Use a trusted, pinned installation and fetch the approved base commit. For Bash:

```bash
set -euo pipefail
change=add-webhook-delivery
test "$(openspec-schema-egm --version)" = 2.0.0
openspec validate "$change" --type change --strict
openspec-schema-egm verify "$change" --phase archive --json
```

Archive adds completed tasks and matching drift evidence. A verifier failure exits nonzero; `--json` reports `ok: false` and `error`. For GitHub Actions, call the [reusable workflow](.github/workflows/verify.yml) once hosted. Replace both `REVIEWED_SHA` values with the same trusted 40-hex commit of this repository. Set the change, phase and event revision in trusted caller configuration.

```yaml
jobs:
  egm:
    uses: lutfi-zain/openspec-schema-egm/.github/workflows/verify.yml@REVIEWED_SHA
    permissions:
      contents: read
    with:
      change: add-webhook-delivery
      verifier_sha: 'REVIEWED_SHA'
      phase: archive
```

After the checks pass, prefer the archive skill. If archiving manually, inspect `openspec instructions archive --change "$change" --json` first, then run `openspec archive "$change"` and inspect the resulting living specs. Resolve conflicts and report any skipped sync. Moving a change does not guarantee spec sync or deployment.

## What the checks cannot prove

Git scope covers the approved base versus HEAD, staged, unstaged and non-ignored untracked paths, including both rename endpoints. Only known bookkeeping in this active change is exempt. Use a clean, single-purpose checkout. External stores and separate implementation repositories are unsupported. Path checks do not establish semantic correctness or detect unrelated edits inside an allowed file.

The verifier checks record consistency. It cannot authenticate an approver, prove reviewer isolation, run your task checks or establish that the reviewed code still matches a written verdict. Protect approvals outside the change, verify the expected base and mode in CI, run the actual tests and require current independent review on the revision being merged.

## Reproduce the checks

From this checkout's root, use Node.js ≥22.20 and Git. For compatibility tests, put the OpenSpec CLI version you want to test on `PATH` (2.4.1 for preset coverage).

```bash
npm ci
npm test
npm run test:compat
```

`npm run test:compat` tests one installed OpenSpec version per run. It checks standalone archive and spec sync in a temporary project. On 2.4+ it also inspects preset instructions and Lite spec skipping. It does not execute agent lifecycle actions.

To rerun just the examples included in `npm test`:

```bash
node --test tests/example.test.js tests/case-study.test.js
```

The webhook test runs the local verifier through the archive checkpoint and executes `node check.mjs` offline. It does not archive the change or contact a receiver. Its reviews, approval and drift report are **synthetic evidence**. Never reuse them. The case study checks route matching with regular expressions and SQLite locking with local connections. It does not run an HTTP server or measure production concurrency.

## Migrate or roll back

- Back up edited schemas. Use the installer's `--force` only to replace edits intentionally. The schema moved from the repository root to `schemas/egm/`. For a schema-only copy, set `EGM_COMMIT` to a reviewed revision with that layout and run `degit "lutfi-zain/openspec-schema-egm/schemas/egm#${EGM_COMMIT:?}" openspec/schemas/egm`.
- Linking [presets](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/docs-lab/customize/presets.md) leaves existing changes on their recorded workflow. To migrate one, replace `schema: egm` in its `.openspec.yaml` with `preset: egm` or an eligible `preset: egm-lite`. Never keep both selectors. Rebuild legacy evidence and repeat review, approval and task checks.
- `openspec preset update` affects active changes. Review the revision diff and recheck them. To undo an update, restore the previous collection SHA and matching verifier. To unlink, first install standalone Full, replace each affected `preset` with `schema: egm`, restore required deltas and repeat Full review. Only then remove the links from `openspec/config.yaml`.

## Manual Google EGM handoff

This is an independent adaptation of [Google EGM 0.2.0](https://github.com/google/elephant-goldfish-model/tree/v0.2.0). Google's [proposed OpenSpec integration](https://github.com/google/elephant-goldfish-model/blob/68238d8db16af931b23c508c6d03bef6f8f16b07/docs/designs/openspec.md) excludes custom schemas. To use Google's reviewers manually, give fresh sessions the designated inputs for each lens, collect cited reports and map their findings into `review.md`. Same-context comments are advisory. Approval does not transfer; complete this workflow's review and human sign-off.

[Apache-2.0](LICENSE) © 2026 [Lutfi](https://github.com/lutfi-zain)
