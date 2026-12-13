# Full review of the webhook retry policy

Synthetic evidence only. These entries illustrate the record format. No person or independent reviewer approved this example. Both rounds cover the same inputs. Round one has one naming nit and no blockers or majors. Round two found no further issues.

The test fingerprints the report without `approval` before inserting the synthetic decision. For a real change, give the report and its digest to the human decision maker and record their actual response.

```egm-review
{
  "version": 1,
  "change": "add-webhook-delivery",
  "mode": "full",
  "rounds": [
    {
      "round": 1,
      "digest": "$DIGEST",
      "reviewers": [
        {"lens":"zoom-out", "status":"completed", "isolated":true, "attempt":1, "evidence":"Proposal: a single retry keeps delivery within the caller's request."},
        {"lens":"inventive-catalyst", "status":"completed", "isolated":true, "attempt":1, "evidence":"Design: reusing the event ID lets the receiver handle duplicates."},
        {"lens":"comprehension", "status":"completed", "isolated":true, "attempt":1, "evidence":"Receiver recovers: 503 followed by 204 gives the caller 204."},
        {"lens":"design", "status":"completed", "isolated":true, "attempt":1, "evidence":"Delivery policy: send accepts the same immutable event twice."},
        {"lens":"structural", "status":"completed", "isolated":true, "attempt":1, "evidence":"The transport owns I/O; deliver only decides whether to retry."},
        {"lens":"style", "status":"completed", "isolated":true, "attempt":1, "evidence":"F1 concerns the name of the verification script in design.md."},
        {"lens":"intermediate-zoom-out", "status":"completed", "isolated":true, "attempt":1, "evidence":"F1 leaves the two-file boundary and retry policy unchanged."},
        {"lens":"implementation-readiness", "status":"completed", "isolated":true, "attempt":1, "evidence":"The plan specifies the exact first-status comparison and second return."},
        {"lens":"codebase-details", "status":"completed", "isolated":true, "attempt":1, "evidence":"Both allowlisted paths are new files at the empty Git base."},
        {"lens":"readiness-style", "status":"completed", "isolated":true, "attempt":1, "evidence":"Task 1.1 names the same check.mjs as the detailed plan."}
      ],
      "findings": [
        {
          "id": "F1",
          "lens": "style",
          "severity": "nit",
          "evidence": "design.md, Detailed Implementation Plan: check.mjs could name the capability more explicitly.",
          "disposition": "DECLINE",
          "resolution": "Keep check.mjs: the example project has just one capability and the plan already names its only check."
        }
      ]
    },
    {
      "round": 2,
      "digest": "$DIGEST",
      "reviewers": [
        {"lens":"zoom-out", "status":"completed", "isolated":true, "attempt":1, "evidence":"Proposal: the retry bound limits extra work even during an outage."},
        {"lens":"inventive-catalyst", "status":"completed", "isolated":true, "attempt":1, "evidence":"The injected send function also supplies deterministic responses for offline checks."},
        {"lens":"comprehension", "status":"completed", "isolated":true, "attempt":1, "evidence":"Receiver stays unavailable: the second 503 ends the call."},
        {"lens":"design", "status":"completed", "isolated":true, "attempt":1, "evidence":"Returning the second send directly rules out a retry loop."},
        {"lens":"structural", "status":"completed", "isolated":true, "attempt":1, "evidence":"The caller still controls scheduling after the final status."},
        {"lens":"style", "status":"completed", "isolated":true, "attempt":1, "evidence":"F1 is settled: check.mjs is unambiguous in this single-capability project."},
        {"lens":"intermediate-zoom-out", "status":"completed", "isolated":true, "attempt":1, "evidence":"The same two attempts cover recovery without a persistent queue."},
        {"lens":"implementation-readiness", "status":"completed", "isolated":true, "attempt":1, "evidence":"The plan checks transport rejection on both the first and second send."},
        {"lens":"codebase-details", "status":"completed", "isolated":true, "attempt":1, "evidence":"The .mjs files run as ESM without adding package metadata to the empty project."},
        {"lens":"readiness-style", "status":"completed", "isolated":true, "attempt":1, "evidence":"The Other status scenario gives concrete success and failure cases: 204 and 400."}
      ],
      "findings": []
    }
  ],
  "approval": {
    "decision": "approved",
    "by": "Synthetic example approver",
    "at": "2026-12-13T10:00:00.000Z",
    "reference": "Synthetic decision for tests/example.test.js only",
    "reviewDigest": "$REVIEW_DIGEST"
  }
}
```
