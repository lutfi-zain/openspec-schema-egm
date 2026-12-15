# Goldfish review: [change name]

[Record preflight results, reviewer reports, outstanding issues and the next decision. Start unapproved. Replace all examples with observed evidence.]

## Preflight

1. Work from the implementation repository root. Substitute the kebab-case directory name under `openspec/changes/` for `<change>`. Require the installed `openspec-schema-egm --version` to report exactly `2.0.1`. Stop on missing tools, version mismatch or command failure. Never auto-download a verifier.
2. Check `.openspec.yaml` for exactly one selector. `schema: egm` or `preset: egm` means `full`. Only `preset: egm-lite` means `lite`. Require delta specs unless Lite explicitly sets `skip_specs: true` for behavior-neutral work.
3. Confirm that the coordinator can inspect the repository, run commands and write the report. For every lens, require a separate fresh context without inherited conversation and read-only access to its assigned material. Read-only access alone does not establish isolation. If unavailable, report **BLOCKED**. Same-context advice or an external handoff cannot substitute for independent review or human approval.

## Review rounds

Before creating `review.md` and before each new round, run `openspec-schema-egm fingerprint <change> --json`. Record `digest` for that round. It binds the change name and exact paths and contents of `.openspec.yaml`, `proposal.md`, `design.md` and every nested `specs/<path>/spec.md`. Freeze those inputs for the round. Apply fixes only after collecting all reports.

Full: run all five stages every round. Assign each of these ten lens IDs exactly once.

| Stage | Lenses | Assignment |
| --- | --- | --- |
| 1 | `zoom-out`, `inventive-catalyst` | In parallel, challenge unnecessary scope and use TRIZ to look for simpler ways to resolve conflicting constraints. |
| 2 | `comprehension` | Dispatch a new reader directly with only `design.md` and the comprehension rubric below. Exclude other artifacts, repository tools, prior reports, summaries and author explanations. |
| 3 | `design`, `structural`, `style` | Examine the architecture and alternatives, consistency across documents, and clarity of the feature description, respectively. |
| 4 | `intermediate-zoom-out` | The fresh reviewer checks the proposal, delta specs and FeatureRange for unnecessary complexity and defensive bloat without seeing prior reports. The coordinator then compares the stage 4 report with earlier reports and fixes to identify contradictions introduced by revisions. |
| 5 | `implementation-readiness`, `codebase-details`, `readiness-style` | Check DetailedRange for open decisions, compare planned files and calls with the repository, and check task wording and verification criteria, respectively. |

Lite: use only `focused` once per round. Independently check the proposed behavior, bounded scope, codebase fit, risks, tests and docs. Verify the no-behavior-change rationale if specs were skipped.

### Comprehension rubric (Full)

For each round, record the new reader's paraphrases under both headings below, 2–5 sentences each. The reader writes both in their own words before identifying ambiguities and missing context.

#### What this proposes

[Describe the proposed change and its observable effects.]

#### How the existing system works, per this document

[Describe the current mechanisms and data flow as `design.md` explains them. State what the document leaves unclear rather than guessing.]

## Evidence and resolutions

Keep one `egm-review` block in `review.md`. This example shows the shape of a **dirty Lite round**, not a completed review. Use the selected mode and its entire roster. Keep every round in sequence starting at 1. Record one result per lens with a specific observation or report citation even if there are no findings. Retry a failed reviewer once in a new context (`attempt`: 2); if still incomplete, stop and report the gap. Never mark a skipped or failed review completed.

```egm-review
{
  "version": 1,
  "change": "<change>",
  "mode": "lite",
  "rounds": [
    {
      "round": 1,
      "digest": "<digest for this round>",
      "reviewers": [
        {
          "lens": "focused",
          "status": "completed",
          "isolated": true,
          "attempt": 1,
          "evidence": "<specific report citation or observation>"
        }
      ],
      "findings": [
        {
          "id": "F1",
          "lens": "focused",
          "severity": "major",
          "evidence": "<path, quote or heading, discrepancy and impact>",
          "disposition": "PROPOSE FIX",
          "resolution": "<where the correction landed and how it was checked>"
        }
      ]
    }
  ]
}
```

Use `"findings": []` only when none were raised. Assign each finding a unique ID across rounds, its reporting lens and its original `blocker`, `major` or `nit` severity. Cite the affected path and quote or heading. Preserve settled findings and reference prior IDs when issues recur. Every disposition needs concrete `resolution` evidence:

- `PROPOSE FIX`: apply the correction and cite the amended passage and check.
- `CONTEST`: cite counterevidence and the outcome of adjudication. An unanswered objection remains open.
- `ESCALATE`: pause for a human decision. Cite that decision and how it was carried out.
- `DECLINE`: for a `nit` only, explain why leaving it unchanged is acceptable.

Count findings **before fixes**. Any blocker or major makes that round dirty even if resolved or contested. Close every finding across all rounds. Full requires the last two consecutive rounds complete and clean on the current `digest`; Lite requires the last one. Re-fingerprint after any input edit and earn fresh clean rounds. Never relabel historical digests. Stop for a human if fixes oscillate or round 5 ends without convergence. A human may authorize a restart, never waive the requirements.

## Human decision

After convergence, save the complete record **without** `approval`. Run `openspec-schema-egm fingerprint <change> --json` again. Confirm `digest` still matches and present the package, report and `reviewDigest` to the human. Both hashes are bare 64-character lowercase hex strings. `reviewDigest` covers the JSON record in field order excluding `approval`, so put material evidence in the record itself.

Only after explicit human approval of this record, add a top-level `approval` member inside the same block. Its value must have this shape:

```json
{
  "decision": "approved",
  "by": "<human name>",
  "at": "<ISO 8601 UTC timestamp ending in Z>",
  "reference": "<reference to the actual decision>",
  "reviewDigest": "<reviewDigest from the final fingerprint>"
}
```

Any change to the reviewed record requires a new fingerprint and human decision. The verifier checks record consistency; it cannot authenticate people or prove reviewer isolation. Use protected external approvals where identity matters.

Run `openspec-schema-egm verify <change> --phase review` before generating `tasks.md`. A report's existence alone grants no permission to proceed.
