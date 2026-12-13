# Implementation tasks

Before creating `tasks.md` in either Full or Lite, work from the implementation repository root. Replace `<change>` with the kebab-case directory name under `openspec/changes/`. Require the installed `openspec-schema-egm --version` to report exactly `2.0.0`. Never auto-download a verifier. Stop on a missing tool, version mismatch or failed command.

Run `openspec-schema-egm verify <change> --phase review` to check the current review and explicit human approval. Then replace the example below with the exact ordered `tasks` strings from the single `egm-plan` block in `design.md`. Prefix each with `- [ ] ` at column one. Keep every ID, description and `; verify: ` criterion unchanged on one line. Use no other checkboxes. Every group must include its tests and documentation. If the plan needs changes, return to design, independent review and human approval.

## 1. Port validation

- [ ] 1.1 Test port bounds and reject values outside 1..65535 in src/port.js; verify: node --test test/port.test.js
- [ ] 1.2 Document port bounds in README.md; verify: the configuration example accepts 65535 and marks 65536 invalid

## Apply

Run `openspec-schema-egm verify <change> --phase apply` before implementation and when resuming. Stay within the approved `files` list. Scope covers committed changes since `base`, staged, unstaged and untracked paths, including both sides of renames. Only recognized bookkeeping in this active change is exempt.

Write each group's regression tests first. Implement the behavior and update the docs in the same group. Change only `[ ]` to `[x]` after the stated check passes. Capture the actual result for each ID.

## Independent drift review and archive

Once all tasks are checked, have a fresh, read-only reviewer independent of the implementer compare the final changes and check results against the approved design and spec scenarios. For Lite without deltas, compare against the proposal and existing behavior. Cite code, tests and observed outcomes. Stop on missing coverage, drift or unavailable isolation. Correct discrepancies and repeat the comparison after changes.

Only on a pass, write `openspec/changes/<change>/drift.json` as plain JSON, without Markdown fences. Copy `reviewDigest` from the current approval in `review.md`. Replace the example keys with exactly the approved task IDs. Record actual passing results, not just commands.

```json
{
  "reviewDigest": "<approved reviewDigest>",
  "reviewer": "<independent reviewer name>",
  "isolated": true,
  "verdict": "pass",
  "evidence": "<comparison of approved behavior with implementation and scenario coverage>",
  "checks": {
    "1.1": "<command, observed passing results and covered boundaries>",
    "1.2": "<observed documentation examples and how they match the contract>"
  }
}
```

Run `openspec-schema-egm verify <change> --phase archive` while the change is still active. Only after it passes, use the project's OpenSpec archive workflow. Confirm the archived change and check the living specs against the approved deltas, or confirm no spec changes for Lite with `skip_specs: true`.
