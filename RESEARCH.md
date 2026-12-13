# OpenSpec × EGM: Delta analysis and improvement proposal

> Research snapshot: 2026-12-13. The audit and proposed milestones below describe the November baseline. For current usage see [README](README.md).
+
+## Decisions after independent review
+
+Both reviewers rejected the initial proposal as an implementation contract. These decisions supersede its examples and release sequencing. The milestone numbers below group the work, not published releases.
+
+### Evidence and enforcement
+
+Aggregate counts hid missing reviewers. A later clean round could also conceal a previous unresolved Major. Record each reviewer, isolation, attempt, cited finding, disposition and resolution in one JSON block in `review.md`. Count a round before fixes. Require the last two Full rounds (one for Lite) to be complete and clean on the current fingerprint. Escalate churn or a fifth unsuccessful round. A human may restart review, not waive the gate. Bind human approval to the review record as well as the change, mode and exact input set. A local report cannot authenticate a human or prove that a harness isolated a reviewer. Use protected external approvals where identity matters.
+
+Review precedes tasks. Check approval before generating them, then check that tasks reproduce the reviewed plan before implementation. At archive, also require completed checkboxes, per-task verification evidence, an independent comparison against the specs and a Git scope check against the approved base. Check committed, staged, unstaged and untracked paths including both sides of renames. Only the current change's known planning artifacts are exempt. The first implementation targets a project-local `openspec/changes` tree in the implementation repository. Fail closed on an unavailable base or unsupported layout.
+
+### Distribution and compatibility
+
+OpenSpec checks file presence, and [lifecycle actions](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/docs-lab/customize/lifecycle-actions.md) depend on agent execution. Neither enforces policy. Run the verifier independently in CI. Require a pinned verifier and stop on missing tools or lifecycle errors: older binaries can treat unknown commands as installation requests. Keep standalone `--schema egm` for Full; it bypasses presets. Use `--preset egm` or explicit `--preset egm-lite` on 2.4+. Lite keeps tracked tasks, requires focused independent review and explicit human approval, and permits absent deltas only with OpenSpec's `skip_specs: true` for behavior-neutral work.
+
+Ship one schema tree, stage installer updates before replacement, distinguish skipped from failed validation, and test the packed distribution. Preset updates can change in-flight instructions. Review the pinned collection revision and recheck active changes before adopting updates. Google's proposed native integration still excludes custom schemas. A manual review handoff can inform findings but does not transfer approval.

## 1. Executive summary

| Component | At publication | Latest stable | Delta |
|---|---|---|---|
| `openspec-schema-egm` | 1.0.1 | 1.0.1 | No subsequent release |
| OpenSpec | 1.16.1 | **2.4.1** | 8 releases |
| Google EGM | 0.1.1 | **0.2.0** | 1 release + 47 subsequent commits on main |
| Native EGM × OpenSpec | None | Proposed, implementation PRs open | Strategic overlap |

Repository created November 4, first stable npm publication November 9. The analysis uses the latest November 9 commit, `baf50a3`, as the adopted baseline.

Sources: [Repository](https://github.com/lutfi-zain/openspec-schema-egm) · [npm registry](https://registry.npmjs.org/openspec-schema-egm) · [OpenSpec releases](https://github.com/Fission-AI/OpenSpec/releases) · [EGM releases](https://github.com/google/elephant-goldfish-model/releases)

### My recommendation

**Keep the custom schema, introduce an OpenSpec-native preset, and make review verification the repository's primary differentiator.**

Do not attempt to replicate Google's entire EGM runtime. Instead, specialize in making adversarial review reproducible, verifiable, and portable across OpenSpec-compatible coding agents.

---

## 2. Understanding the current repository

The repository is a declarative OpenSpec schema with two installers, five artifact templates, and behavioral instructions for AI agents.

Its actual dependency graph is:

```mermaid
flowchart TD
    P[Proposal<br/>Six-lens shootdown]
    S[Delta Specifications]
    D[Technical Design<br/>Detailed Implementation Plan]
    R[Goldfish Review<br/>Five-stage gauntlet]
    T[Tracked Tasks]
    A[Apply]
    AR[Archive]

    P --> S
    P --> D
    S --> R
    D --> R
    R --> T
    T --> A
    A --> AR
```

### What is already valuable

- Adversarial review is integrated into the specification lifecycle.
- Review precedes implementation task generation.
- Architecture and detailed implementation are separated.
- The Zero-Decision Rule reduces implementation ambiguity.
- Two consecutive clean review rounds are required by instruction.
- Installation is lightweight and dependency-free.
- The schema works independently of Google's plugin installation at the instructional level.

### What is actually enforced

This distinction is important.

| Capability | Current mechanism | Enforced? |
|---|---|---|
| Artifact dependency order | OpenSpec artifact graph | Yes, for artifact readiness |
| Task tracking | OpenSpec task tracking | Yes |
| Fresh-context reviewers | Prompt instructions | No |
| Five-stage reviewer execution | Prompt instructions | No |
| Two clean rounds | Prompt instructions | No |
| Review approval | Markdown report | No |
| Implementation file allowlist | Prompt instructions | No |
| Test-first development | Prompt instructions | No |

OpenSpec determines artifact completion by checking whether the generated files exist. It does not inspect whether `review.md` contains a valid approval.

That means an incomplete review report can satisfy the artifact dependency.

Sources: [Local schema](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/schema.yaml) · [Review template](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/templates/review.md) · [OpenSpec artifact completion implementation](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/src/core/artifact-graph/state.ts)

---

## 3. OpenSpec updates since publication

## Release timeline

| Release | Date | Relevant changes | Impact |
|---|---|---|---|
| [1.17.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v1.17.0) | Nov 9 | Safer upgrades, command-file deprecation | Low |
| [2.0.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.0.0) | Nov 11 | Skills-only delivery, removed `/opsx:*` commands | High |
| [2.1.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.1.0) | Nov 17 | Global skills, explicit project scope | Medium |
| [2.1.1](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.1.1) | Nov 19 | Offline skills, stricter validation, safer archive | High |
| [2.2.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.2.0) | Nov 24 | Unified `/openspec` router | High |
| [2.3.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0) | Dec 2 | Lifecycle actions | **Very high** |
| [2.4.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.4.0) | Dec 11 | Presets, dedicated store checkouts | **Very high** |
| [2.4.1](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.4.1) | Dec 12 | Safer updates, persistent skill scope | Medium |

### Important compatibility finding

I compared the upstream built-in `spec-driven/schema.yaml` from OpenSpec 1.16.1 and 2.4.1.

**Both files have identical SHA-256 hashes.**

The OpenSpec major version transition does not itself require rewriting our schema format. The significant changes are around workflow delivery, validation, extensibility, and distribution.

Sources: [1.16.1 schema](https://github.com/Fission-AI/OpenSpec/blob/v1.16.1/schemas/spec-driven/schema.yaml) · [2.4.1 schema](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/schemas/spec-driven/schema.yaml)

## 3.1. Presets: the biggest distribution opportunity

OpenSpec 2.4 introduces a native way to distribute:

- Custom schemas
- Artifact-specific rules
- Shared context
- Apply and archive guidance
- Lifecycle actions

Currently, our users install the schema and manually copy recommended configuration into `openspec/config.yaml`.

A preset could package that experience into one operation.

**Proposed installation:**

```bash
openspec preset add egm https://github.com/lutfi-zain/openspec-schema-egm
```

**Proposed updates:**

```bash
openspec preset update
```

OpenSpec records the source commit, improving reproducibility compared with downloading individual files from `main`.

The npm installer should remain available for standalone schema installation and older clients.

> Compatibility constraint: OpenSpec versions before 2.4 silently ignore preset links. Preset adoption must require upgrading all participating machines, agents, and CI environments.

Source: [Official presets documentation](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/docs-lab/customize/presets.md)

## 3.2. Lifecycle actions: natural EGM integration points

OpenSpec 2.3 introduced reusable actions around change creation, implementation, and archival.

These fit our workflow directly.

| Lifecycle checkpoint | Proposed EGM action |
|---|---|
| Before creation | Check overlapping changes and reviewer capabilities |
| After creation | Establish review scope and affected specifications |
| Before apply | Check review convergence, approval, and artifact freshness |
| After apply | Compare implementation against approved specifications |
| Before archive | Check task completion, validation, and unresolved findings |
| After archive | Suggest a living-spec drift audit |

Lifecycle actions are agent instructions, not enforced CI checks. They should invoke a deterministic verifier where enforcement matters.

Source: [OpenSpec lifecycle actions](https://openspec.dev/docs/lifecycle-actions)

## 3.3. Skills and router

The README still centers manual CLI instruction retrieval.

The recommended 2.x experience should instead support natural-language routing:

```text
/openspec Propose a webhook delivery system using the EGM schema.
```

```text
/openspec Review the change, then apply it when approved.
```

Keep explicit CLI instructions for automation and troubleshooting, but distinguish retrieving instructions from executing an implementation.

## 3.4. Archive behavior

The README advertises automatic three-way AST merging.

OpenSpec now explicitly describes its deterministic CLI merge as being in maintenance mode and recommends the archive skill for AI-agent workflows.

We should remove unsupported atomicity and merge guarantees and describe the actual supported archive paths.

Source: [OpenSpec CLI implementation](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/src/cli/index.ts) · [Archive direction #2033](https://github.com/Fission-AI/OpenSpec/issues/2033)

---

## 4. Google Elephant-Goldfish Model updates

## 4.1. EGM v0.2.0: December 4

Google's latest stable release expands EGM beyond formal design-document review.

| Feature | Description | Relevance |
|---|---|---|
| `egm-lite` | Lightweight workflow for small engineering changes | High |
| `egm-in-chat` | Same-context document brainstorming and review | Medium |
| Capability preflight | Checks available tools before starting workflows | **Critical** |
| Fresh-context verification | Independent review requires suitable subagents | **Critical** |
| Explicit execution phases | Checklist, execution, review | High |
| Unified OpenAI packaging | Nine skills for ChatGPT web and desktop | Low |

Source: [EGM v0.2.0 release](https://github.com/google/elephant-goldfish-model/releases/tag/v0.2.0)

### The most important lesson

EGM now makes a clearer distinction between:

- A reviewer with no write permissions.
- A reviewer with no inherited conversation history.
- An orchestrator capable of accessing artifacts and executing commands.
- A same-context review that cannot claim independence.

Our schema currently suggests read-only subagents as an isolation mechanism.

That is insufficient. **Read-only access and context isolation are separate properties.**

Source: [EGM execution instructions](https://github.com/google/elephant-goldfish-model/blob/v0.2.0/resources/execution_instructions.md)

## 4.2. Review protocol differences

Several discrepancies already existed against EGM 0.1.1 and remain relevant in 0.2.0.

| Review stage | Current repository | Upstream EGM | Recommendation |
|---|---|---|---|
| Initial Zoom-Out | Simplicity, YAGNI | Zoom-Out + Inventive Catalyst in parallel | Move TRIZ here |
| Comprehension | General package review | Direct, isolated, document-only reviewer | Restrict reviewer context |
| Design Critique | Design + TRIZ | Design, structural, style | Separate strategic and technical critique |
| Intermediate Zoom-Out | Defensive bloat | Reassess changes introduced during critique | Preserve initial findings for comparison |
| Implementation Readiness | Zero-Decision audit | Readiness, codebase details, style | Add explicit reviewer responsibilities |

Source: [EGM review protocol](https://github.com/google/elephant-goldfish-model/blob/v0.2.0/skills/egm-review/SKILL.md)

### Convergence rules that we should adopt

The upstream iterative review loop defines:

- Two consecutive clean rounds.
- Cleanliness evaluated **before** applying that round's fixes.
- Missing reviewers invalidate a clean round.
- Failed reviewers are retried once.
- Five-round cap.
- Human escalation when churn occurs or the cap is reached.
- Previously settled findings distinguished from new unresolved findings.

Our schema only expresses the two-clean-round requirement.

We should adopt the missing safeguards while explicitly describing whole-package convergence as our own stricter adaptation.

Source: [EGM review-loop protocol](https://github.com/google/elephant-goldfish-model/blob/v0.2.0/skills/egm-review-loop/SKILL.md)

## 4.3. Changes after EGM 0.2.0

The upstream comparison contains 47 additional commits after the latest stable release.

Relevant developments include:

| Development | Status |
|---|---|
| [Native OpenSpec RFC](https://github.com/google/elephant-goldfish-model/pull/450) | Merged design |
| [Evidence requirements for Blockers and Majors](https://github.com/google/elephant-goldfish-model/commit/ce340e57eff0ffe45eb6c692478c20ee6ecf58a5) | Main only |
| [Clarified write-limit enforcement](https://github.com/google/elephant-goldfish-model/commit/77fc7c51c77fb02603c6a24ca642794ac318ace4) | Main only |
| [Evidence-ranked drift reports](https://github.com/google/elephant-goldfish-model/commit/fc126bc30ca70598509052120976347bb85b4c9b) | Main only |
| [Expanded native OpenSpec design](https://github.com/google/elephant-goldfish-model/pull/675) | Merged design |
| [Unified `/egm` workflow router](https://github.com/google/elephant-goldfish-model/commit/0ea9ff6db731676878ede3385cf99a2e4fdf0c16) | Main only |

These are useful signals for our roadmap, but should not be advertised as released EGM functionality.

---

## 5. The strategic development: Google's native OpenSpec integration

This is the most consequential finding.

On December 11, Google merged a detailed proposed design for native, in-place OpenSpec integration with EGM.

- [Full design specification](https://github.com/google/elephant-goldfish-model/blob/68238d8db16af931b23c508c6d03bef6f8f16b07/docs/designs/openspec.md)
- [Phase 1 implementation PR #676](https://github.com/google/elephant-goldfish-model/pull/676): open
- [Phase 2 implementation PR #677](https://github.com/google/elephant-goldfish-model/pull/677): open
- [Manual OpenSpec handoff experiment #537](https://github.com/google/elephant-goldfish-model/issues/537): open

The design is merged. The implementation is not yet released.

## How Google's approach differs from ours

| Dimension | Our repository | Google's proposed integration |
|---|---|---|
| Starting point | OpenSpec | EGM |
| Integration mechanism | Custom schema | Format modules inside EGM |
| Schema | `egm` | Built-in `spec-driven` |
| Review artifact | Persistent `review.md` | External scratch reports |
| Detailed plan | Inside `design.md` | `tasks.md` |
| Review timing | Before task generation | After task generation in full mode |
| Lightweight mode | None | Proposed lite profile |
| Reviewer runtime | Agent interprets schema | EGM plugin and personas |
| Validation | Mostly instructional | Delegated OpenSpec CLI checks |
| Custom schema support | Core functionality | Explicitly excluded from initial design |

The upstream design explicitly lists custom OpenSpec schemas as a non-goal for its first version.

**Our repository still has a distinct purpose.**

Google is bringing OpenSpec support to EGM users. We are bringing EGM-inspired review discipline to OpenSpec users.

Those are complementary approaches.

### Recommended positioning

| Avoid competing on | Differentiate through |
|---|---|
| Reimplementing every EGM skill | Native OpenSpec workflow integration |
| Maintaining a parallel plugin runtime | Portable review contracts |
| Duplicating Google reviewer personas indefinitely | Versioned reviewer mappings |
| Generic AI review instructions | Verifiable review evidence |
| Another command router | Presets and existing OpenSpec skills |
| Claiming official EGM equivalence | Explicit, documented adaptations |

---

## 6. Current repository defects

These should be addressed before introducing new features.

## P0: Correctness

| ID | Finding | Location | Consequence |
|---|---|---|---|
| C01 | Invalid rename syntax using bold `FROM:` and `TO:` | [templates/spec.md:39–43](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/templates/spec.md#L39) | OpenSpec's parser can miss renames |
| C02 | Missing canonical `## Why` and `## What Changes` headings | [templates/proposal.md](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/templates/proposal.md) | Proposal parsing and metadata extraction can fail |
| C03 | `operations.*.guidance` uses multiline strings instead of arrays | [README.md:199–207](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/README.md#L199) | OpenSpec ignores the guidance |
| C04 | Quickstart uses nonexistent top-level `openspec apply` command | [README.md:163](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/README.md#L163) | Incorrect execution instructions |
| C05 | Review template contains unconditional approval | [templates/review.md:45–49](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/templates/review.md#L45) | Incomplete reviews can appear approved |
| C06 | Scenario removal conflated with requirement removal | [schema.yaml:33](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/schema.yaml#L33) | Invalid or conflicting delta specifications |
| C07 | Installer suppresses validation failures | [bin/cli.js:64–70](https://github.com/lutfi-zain/openspec-schema-egm/blob/baf50a3/bin/cli.js#L64) | Invalid installations can appear successful |

Parser evidence: [Rename parser](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/src/core/parsers/requirement-blocks.ts) · [Proposal parser](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/src/core/parsers/change-parser.ts) · [Configuration parser](https://github.com/Fission-AI/OpenSpec/blob/v2.4.1/src/core/project-config.ts)

### Example: ignored configuration

Current:

```yaml
operations:
  apply:
    guidance: |
      Verify that review.md has zero unresolved Blockers.
```

Required structure:

```yaml
operations:
  apply:
    guidance:
      - Verify that review.md contains an approved verdict.
      - Reject unresolved Blocker and Major findings.
      - Confirm that reviewed artifacts have not changed.
```

This issue exists against both the previous and current OpenSpec versions.

## P1: Review integrity

| ID | Finding | Recommended correction |
|---|---|---|
| R01 | No capability preflight | Verify reviewer isolation and artifact access |
| R02 | TRIZ assigned to wrong stage | Run alongside initial zoom-out |
| R03 | No comprehension-specific isolation | Give naive reviewer only the designated target |
| R04 | No missing-reviewer policy | Retry once, then mark incomplete |
| R05 | No round cap | Escalate after five rounds |
| R06 | No churn detection | Detect repeated contradictory fixes |
| R07 | No artifact freshness check | Invalidate approval when reviewed inputs change |
| R08 | Reviewer standards referenced but not shipped | Supply self-contained rubrics or pinned references |
| R09 | No explicit approval authority | Define approval and exception ownership |
| R10 | No implementation-task parity check | Ensure generated tasks match the reviewed plan |

## P1: Engineering and distribution

- `npm test` only executes `node bin/cli.js --help`.
- No automated schema compatibility matrix.
- No complete example change suitable for regression testing.
- Node and shell installers overwrite files directly.
- The shell installer downloads mutable `main` content.
- No deterministic review report validation.
- Installation success and validation success are not distinguished.
- The README's comparative case study lacks committed reproduction fixtures.

---

## 7. Proposed architecture

I recommend evolving the project into three complementary layers.

```mermaid
flowchart TD
    USER[Developer / Coding Agent]

    USER --> OS[OpenSpec Skills and Router]

    OS --> PRESET[EGM Preset]
    PRESET --> SCHEMA[EGM Custom Schema]
    PRESET --> LIFE[Lifecycle Actions]
    PRESET --> RULES[Rules and Operations]

    SCHEMA --> PLAN[Proposal, Specs, Design]
    PLAN --> REVIEW[Goldfish Review]

    REVIEW --> EVIDENCE[Review Evidence]
    EVIDENCE --> VERIFY[Deterministic Verifier]

    LIFE --> VERIFY
    CI[CI Pipeline] --> VERIFY

    VERIFY -->|Pass| TASKS[Tasks and Implementation]
    VERIFY -->|Fail| REVIEW

    TASKS --> DRIFT[Implementation Drift Check]
    DRIFT --> ARCHIVE[OpenSpec Archive]
```

### Layer 1: Schema

Preserve the current custom workflow.

Responsible for:

- Artifact ordering
- Templates
- Reviewer instructions
- Review scope
- Implementation boundaries
- Task tracking

### Layer 2: Preset

Distribute the recommended workflow natively through OpenSpec.

Responsible for:

- Shared rules
- Operation guidance
- Lifecycle actions
- Configuration defaults
- Versioned distribution

### Layer 3: Verifier

Introduce a small, deterministic Node.js verifier.

Responsible for:

- Review report structure
- Reviewer completion
- Convergence calculations
- Approval status
- Artifact freshness
- Task-to-plan consistency where mechanically checkable
- CI-compatible exit codes

The verifier should not attempt to determine whether a design is technically good. Semantic judgment belongs to reviewers and humans.

It should determine whether the declared review process has sufficient, internally consistent evidence.

---

## 8. Proposed features

## F01. Verifiable Goldfish review gate

**Priority: P0**

Current:

```text
review.md exists
    → tasks become available
```

Proposed:

```text
review evidence recorded
    → required reviewers completed
    → consecutive clean rounds confirmed
    → approval recorded
    → reviewed inputs unchanged
    → verification passes
    → implementation permitted
```

Suggested command:

```bash
npx openspec-schema-egm verify add-webhook-delivery
```

Example output:

```text
EGM Review Verification

Reviewer coverage       PASS  5/5 stages
Independent review      PASS  recorded
Clean rounds            PASS  2 consecutive
Unresolved blockers     PASS  0
Unresolved majors       PASS  0
Artifact freshness      PASS
Approval                PASS

Verdict: APPROVED
```

A verifier can check recorded isolation evidence, but cannot independently prove that a model received no inherited context without harness support.

### Acceptance criteria

- Missing reviewer fails verification.
- One clean round fails verification.
- Two nonconsecutive clean rounds fail verification.
- Unresolved Blocker or Major fails verification.
- Editing an approved specification invalidates approval.
- An untouched template cannot pass verification.
- Machine-readable output is available for CI.

---

## F02. Structured review evidence

**Priority: P0**

Keep a human-readable `review.md`, backed by structured metadata.

For example:

```yaml
reviewVersion: 1
mode: full
status: approved

inputs:
  proposal.md: sha256:...
  design.md: sha256:...
  specs/auth/spec.md: sha256:...

rounds:
  - round: 1
    reviewersCompleted: true
    blockers: 1
    majors: 2
    nits: 3

  - round: 2
    reviewersCompleted: true
    blockers: 0
    majors: 0
    nits: 1

  - round: 3
    reviewersCompleted: true
    blockers: 0
    majors: 0
    nits: 0
```

The verifier should derive convergence from recorded results rather than trusting a manually entered `converged: true`.

The final format should be selected to preserve the lightweight installer and avoid unnecessary parsing dependencies.

---

## F03. Review capability preflight

**Priority: P0**

Before dispatching reviewers, establish:

| Capability | Required for independent review? |
|---|---|
| Fresh conversation context | Yes |
| Access to designated artifacts | Yes |
| Read-only reviewer permissions | Recommended as a strict local requirement |
| Repository access for orchestrator | Yes |
| Command execution for orchestrator | Yes |
| Nested subagent support | No, direct dispatch is acceptable |
| Google EGM plugin installed | No, if equivalent local rubrics are supplied |

When isolation is unavailable:

```text
Review status: BLOCKED

Independent Goldfish review cannot be established.
Same-context critique may be performed as advisory feedback,
but cannot satisfy the independent review gate.
```

Never silently downgrade an independent review into self-review.

---

## F04. OpenSpec-native preset

**Priority: P1**

Proposed repository layout:

```text
openspec-schema-egm/
├── presets/
│   └── egm.yaml
├── schemas/
│   └── egm/
│       ├── schema.yaml
│       └── templates/
│           ├── proposal.md
│           ├── spec.md
│           ├── design.md
│           ├── review.md
│           └── tasks.md
├── bin/
│   └── cli.js
├── src/
│   └── verify.js
├── examples/
│   └── webhook-delivery/
├── tests/
├── install.sh
├── package.json
└── README.md
```

Maintain one canonical schema source. Update the npm and shell installers to consume that source rather than maintaining duplicate template trees.

Because direct `degit` installation currently depends on the existing root layout, this migration must include explicit installation-path compatibility planning.

---

## F05. Lightweight review profile

**Priority: P2**

The current five-stage gauntlet is appropriate for substantial engineering changes but potentially expensive for small fixes.

Introduce two explicit profiles.

| Capability | EGM Lite | EGM Full |
|---|---|---|
| Intended use | Small fixes, bounded refactoring | Features, migrations, architecture |
| Proposal | Concise | Full six-lens exploration |
| Specifications | When behavior changes | Required for behavioral changes |
| Design | Minimal decision record | Full detailed plan |
| Review | Focused independent review | Five-stage gauntlet |
| Convergence | Explicit lightweight policy | Two consecutive clean rounds |
| Execution approval | Required | Required |
| Drift verification | Targeted | Full scope |

Do not route high-risk changes into Lite merely because they touch few files.

Database migrations, public API changes, authentication, financial logic, and irreversible operations should default to Full.

The repository's Lite profile would be an adaptation inspired by `egm-lite`, not an assertion of exact upstream equivalence.

---

## F06. Implementation drift detection

**Priority: P1**

The current schema focuses heavily on pre-implementation review. It needs a complementary post-implementation check.

| Check | Mechanism |
|---|---|
| Changed files outside approved scope | Deterministic Git diff inspection |
| Missing required verification evidence | Structured task validation |
| Incomplete tasks | OpenSpec task tracking |
| Changed specifications after approval | Input hashes |
| Implementation contradicts requirements | Independent semantic reviewer |
| Missing scenario coverage | Reviewer-assisted traceability |
| Unsupported architecture decisions | Reviewer-assisted comparison |

This is where the repository could provide value beyond an ordinary review prompt.

Source inspiration: [Upstream EGM drift-report changes](https://github.com/google/elephant-goldfish-model/commit/fc126bc30ca70598509052120976347bb85b4c9b)

---

## F07. Real compatibility and regression testing

**Priority: P0**

Introduce a test matrix covering:

| Test category | Cases |
|---|---|
| OpenSpec compatibility | 1.16.1, 2.0.0, 2.3.0, 2.4.1 |
| Schema | Validation, resolution, dependencies, instruction generation |
| Delta specifications | Added, modified, removed, renamed |
| Review | Incomplete, stale, rejected, converged |
| Installer | Local, global, invalid schema, missing CLI, repeated installation |
| Presets | Add, resolve, update on supported versions |
| Complete workflow | Proposal through archival using isolated fixtures |

Use Node's built-in test runner where practical to retain the lightweight dependency model.

Also publish a reproducible fixture demonstrating the existing README's route-collision and SQLite contention case study.

---

## 9. Recommended release roadmap

## v1.0.2: Correctness patch

Fix existing defects without changing the workflow architecture.

- [ ] Correct proposal headings.
- [ ] Correct rename syntax.
- [ ] Correct scenario-removal guidance.
- [ ] Correct configuration array types.
- [ ] Correct CLI and skill usage.
- [ ] Remove unconditional approval from the review template.
- [ ] Correct artifact-order description.
- [ ] Distinguish installation from validation success.
- [ ] Add baseline schema and template regression tests.
- [ ] Correct unsupported merge guarantees.

**Exit criteria:** Valid examples and working installation against the supported baseline and current OpenSpec release.

## v1.1.0: EGM protocol alignment

- [ ] Introduce reviewer capability preflight.
- [ ] Align reviewer allocation with EGM 0.2.0.
- [ ] Move TRIZ to initial strategic review.
- [ ] Isolate naive-reader comprehension.
- [ ] Introduce retry and missing-reviewer policy.
- [ ] Introduce five-round cap and churn detection.
- [ ] Define evidence and disposition requirements.
- [ ] Introduce explicit human approval.
- [ ] Document intentional differences from upstream EGM.

**Exit criteria:** Every required reviewer has an explicit input contract, output contract, failure policy, and approval implication.

## v1.2.0: Deterministic verification

- [ ] Structured review evidence.
- [ ] `verify` CLI command.
- [ ] Artifact fingerprinting.
- [ ] Stale approval detection.
- [ ] Machine-readable verification results.
- [ ] CI integration.
- [ ] Implementation scope checks.
- [ ] Complete workflow fixture.

**Exit criteria:** Invalid, incomplete, and stale reports consistently fail the verifier.

## v2.0.0: OpenSpec-native distribution

- [ ] Native preset collection.
- [ ] Lifecycle actions.
- [ ] Canonical schema directory migration.
- [ ] Updated npm and shell installers.
- [ ] OpenSpec router-first documentation.
- [ ] Migration guide.
- [ ] Compatibility matrix.
- [ ] Optional lightweight profile.
- [ ] Evaluate interoperability with Google's native integration once released.

**Exit criteria:** A fresh OpenSpec 2.4+ project can adopt the complete EGM workflow through a preset without manually copying configuration.

---

## 10. What I would deliberately not build

| Idea | Reason |
|---|---|
| A complete EGM plugin reimplementation | Duplicates Google's maintenance effort |
| A proprietary agent orchestration runtime | Creates unnecessary harness coupling |
| A custom OpenSpec parser | Upstream already owns specification validation |
| A replacement OpenSpec router | Available since 2.2 |
| Automatic approval based only on an LLM verdict | Insufficient independent evidence |
| Immediate migration to Google's proposed workflow | Not released and excludes custom schemas |
| Mandatory dedicated OpenSpec stores | Unnecessary for ordinary projects |
| Dropping standalone schema support immediately | Existing users still benefit from it |

---

## 11. Priority assessment

| Improvement | User value | Effort | Priority |
|---|---|---|---|
| Fix invalid templates and configuration | Very high | Low | **P0** |
| Correct review approval semantics | Very high | Low | **P0** |
| Capability preflight | Very high | Low | **P0** |
| EGM reviewer alignment | High | Low | **P0** |
| Compatibility test suite | Very high | Medium | **P0** |
| Deterministic review verifier | Very high | Medium | **P0** |
| Native presets | Very high | Medium | **P1** |
| Lifecycle integration | High | Medium | **P1** |
| Implementation drift detection | High | Medium | **P1** |
| Reproducible benchmark | High | Medium | **P1** |
| Lite profile | Medium–high | Medium | **P2** |
| Native Google EGM interoperability | Potentially high | Uncertain | Monitor upstream |

---

## Final recommendation

The original repository successfully established the artifact workflow. The next iteration should establish **trust in the review process**.

The most valuable product direction is:

> **An OpenSpec-native adversarial review workflow with independently reviewed specifications, verifiable approval evidence, and implementation drift detection.**

OpenSpec now provides the distribution and lifecycle infrastructure. Google EGM provides the evolving review methodology. This repository can specialize in connecting those two through explicit, testable contracts.

Start with **v1.0.2 correctness fixes**, then build the **review verifier**. Those improvements remain valuable regardless of whether Google's native OpenSpec integration lands tomorrow or several months from now.
