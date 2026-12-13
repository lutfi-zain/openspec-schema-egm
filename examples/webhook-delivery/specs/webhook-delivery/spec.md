# Webhook delivery

## Purpose

Define when an idempotent webhook gets a second delivery attempt and what the caller receives.

## ADDED Requirements

### Requirement: Bound retries by status

The sender SHALL retry the same event exactly once on an initial 503 and return the last status. It SHALL propagate transport errors without retrying them.

#### Scenario: Receiver recovers
- **WHEN** the receiver returns 503 then 204
- **THEN** both sends carry the same event and the caller receives 204

#### Scenario: Receiver stays unavailable
- **WHEN** the receiver returns 503 twice
- **THEN** the caller receives 503 without a third send

#### Scenario: Other status
- **WHEN** the first response is 204 or 400
- **THEN** the caller receives that status after one send

#### Scenario: Transport error
- **WHEN** a send rejects
- **THEN** the caller receives the original error without another attempt
