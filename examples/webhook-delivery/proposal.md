# Proposal: Retry a webhook once after HTTP 503

- Author: Elephant (example role)
- Date: 2026-12-13 (example date)

> Full example, synthetic evidence only. Run `node --test tests/example.test.js` from the repository root with dependencies installed. The test checks the local 2.0.0 CLI, creates a temporary Git repository and fills in the base and fingerprints there. Never reuse this review, approval or drift report for a real change.

## Why

A receiver can briefly return 503 during a restart. Callers need a bounded retry for an idempotent webhook and a final status they can act on.

## What Changes

Retry the same event once within the caller's request if the first status is 503. Return the last status or propagate the original transport error.

## Capabilities

### New Capabilities

- `webhook-delivery`: Decide when to retry an idempotent webhook and what result to return.

### Modified Capabilities

None. The example starts from an empty repository.

## Impact

Add the `webhook-delivery` capability in `delivery.mjs` and exercise it offline in `check.mjs`. The caller still supplies the transport and handles failed deliveries.

The new `deliver(event, send)` API needs no new dependencies or stored data.

## Goals and Non-Goals

- Goals: Recover from 503 followed by 204 in two sends. Stop after a second 503.
- Non-goals: Retry other statuses or transport errors, schedule later attempts or deduplicate events on the sender.

## Six-Lens Shootdown

- **Need:** A single send leaves recovery entirely to each caller. Reuse the caller's transport for the second attempt.
- **Cost:** One extra send at most. Retrying every failure could amplify an outage.
- **Caller experience:** Return the last status. Let callers catch transport errors as usual.
- **Compatibility:** Opt in only for receivers that deduplicate by event ID. A retry could otherwise repeat a side effect.
- **Diagnostics:** The transport can record each attempt by event ID without logging the payload.
- **Maintenance:** Keep the policy in one function. Leave scheduling and backoff to the caller.

## Alternatives Weighed

The example author rejected a persistent queue because delivery would outlive the call and the API could no longer return the final status directly.
