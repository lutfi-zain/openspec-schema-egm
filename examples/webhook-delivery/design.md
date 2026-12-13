# Delivery policy

## Part 1: Feature Architecture (FeatureRange)

### 1. Heilmeier Catechism & Problem Context

1. **What are we trying to do?** Give a webhook one more chance if the receiver briefly becomes unavailable.
2. **How is it done today, and what are the limits of current practice?** The example starts without a delivery helper. A caller using `send` directly must decide what to do after a 503.
3. **What is new and why should it work?** `deliver` retries once on 503. If the receiver recovers between sends, it can accept the same event.
4. **Who cares, and what difference will it make?** Callers get the final status without writing their own retry loop.
5. **What are the risks?** A retry adds load during outages and can repeat side effects if the receiver ignores event IDs.
6. **How much will it cost?** Example budget: at most one extra transport call per delivery and no new infrastructure.
7. **How long will it take?** Example time limit: one engineering day for the helper and offline checks.
8. **What are the mid-term and final exams?** First, run the check before the helper exists and expect failure. Finally, require all six response sequences across the four scenarios to pass.

### 2. Architecture and contracts

The caller passes an immutable event with a stable ID and an async `send(event)` function that returns an HTTP status number. The receiver must deduplicate by ID. An immediate retry can add one request during an outage, so the caller keeps control of any later attempts.

### 3. Decisions and trade-offs

[Bound retries by status](specs/webhook-delivery/spec.md#requirement-bound-retries-by-status) requires the last status or original error. Use a single conditional instead of a retry loop. The caller waits for a second send after 503, but a repeated 503 cannot trigger a third request.

## Detailed Implementation Plan

### Scope and execution order

Write `check.mjs` first. Record the events passed to the transport and compare the count, identity and final result for each spec scenario. The check should fail before `delivery.mjs` exists.

- Receiver recovers: 503 then 204 returns 204 after two sends.
- Receiver stays unavailable: two 503s return 503 after two sends.
- Other status: 204 and 400 each return unchanged after one send.
- Transport error: reject on the first send or after a 503. Expect the same error and no further send.

Export async `deliver(event, send)` from `delivery.mjs`. Await the first status. If it is 503, return `send(event)` directly to prevent a third attempt. Otherwise return the first status. Do not catch rejections.

Run `node check.mjs`. The delta spec documents the contract. Only the two new modules belong in the implementation.

### Reviewed plan

```egm-plan
{
  "base": "$BASE",
  "files": ["check.mjs", "delivery.mjs"],
  "tasks": ["1.1 Test and implement one retry on HTTP 503; verify: node check.mjs"]
}
```
