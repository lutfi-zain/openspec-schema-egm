# Technical design: [change name]

<!-- Read this change's .openspec.yaml. Use exactly one selector.
Full (schema: egm or preset: egm): answer all eight questions, retain the
semantic split and link decisions to delta requirements.
Lite (preset: egm-lite only): replace FeatureRange with a short decision,
risk and expected behavior. Explain why behavior is unchanged if omitting
deltas with skip_specs: true. Keep the detailed plan and JSON in both modes. -->

## Part 1: Feature Architecture (FeatureRange)

### 1. Heilmeier Catechism & Problem Context

1. **What are we trying to do?** [Articulate problem without jargon.]
2. **How is it done today, and what are the limits of current practice?** [Current architecture bottlenecks.]
3. **What is new in our approach and why do we think it will succeed?** [Core architectural innovation.]
4. **Who cares? If we are successful, what difference will it make?** [Impact on latency, throughput, or DX.]
5. **What are the risks?** [Key technical unknowns.]
6. **How much will it cost?** [Infrastructure, compute, or token budgets.]
7. **How long will it take?** [Rough engineering timeline.]
8. **What are the mid-term and final "exams" to check for success?** [Quantifiable success metrics.]

### 2. Architecture and contracts

[Trace a request or event through the system. Identify owners of state, interface signatures, failure behavior and boundaries that must not change.]

### 3. Decisions and trade-offs

[For each choice, cite the requirement or constraint, explain why the alternative falls short and describe the cost of the chosen approach.]

## Detailed Implementation Plan

<!-- Semantic split: FeatureRange ends at this heading. DetailedRange starts here.
Zero-Decision Rule: settle every implementation choice before review. -->

### Scope and execution order

[Explain each file's role and the specific changes to its symbols, including additions, deletions and renames. Name excluded behavior. Map each scenario to the steps, regression tests, expected results and documentation that cover it.]

### Reviewed plan

Replace the example with exactly one `egm-plan` block containing strict JSON. The plan is the source for `tasks.md`; wait for human approval and review verification before creating that file.

- `base`: capture `git rev-parse HEAD` in the implementation repository **before implementation**. Use the full, locally available commit ID (40 or 64 lowercase hex digits). Do not move the base to hide changes.
- `files`: list every permitted file once, relative to the repository root, including tests, docs and both endpoints of each rename. No globs, directories, traversal, symlinks or `openspec/` paths. Everything else is out of scope except this change's recognized planning and evidence files.
- `tasks`: order work by numeric group. Give each task a unique `X.Y` ID, a concrete action, the literal separator `; verify: ` and an executable command or observable pass criterion on the same line. Include tests and documentation in **each** group, not a final catch-up group.

```egm-plan
{
  "base": "<full pre-implementation Git commit ID>",
  "files": ["src/port.js", "test/port.test.js", "README.md"],
  "tasks": [
    "1.1 Test port bounds and reject values outside 1..65535 in src/port.js; verify: node --test test/port.test.js",
    "1.2 Document port bounds in README.md; verify: the configuration example accepts 65535 and marks 65536 invalid"
  ]
}
```
