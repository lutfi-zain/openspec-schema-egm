# Proposal: [Change name]

- Author: [Name or handle]
- Date: [YYYY-MM-DD]

## Why

[Describe the current problem, who experiences it and why it matters now.]

## What Changes

- [Describe the observable change. Mark any breaking change **BREAKING**.]

## Capabilities

<!-- Use exact capability paths relative to openspec/specs/. For behavior-neutral Lite with skip_specs: true, replace the lists with the reason no requirements change. -->

### New Capabilities

- `<capability-path>`: [Durable behavior this capability owns]

### Modified Capabilities

- `<existing-capability-path>`: [Existing requirements affected and how they change]

## Impact

[Name affected services, APIs, dependencies, data and expected file scope.]

## Goals and Non-Goals

- Goals: [Measurable outcomes]
- Non-goals: [Explicit exclusions]

## Six-Lens Shootdown

<!-- Full: cover all six. Lite: retain the relevant risks. -->

- Contrarian / YAGNI: [What could we omit or reuse?]
- Cost, quota and token economics: [Which workload or resource limit drives cost?]
- UX and developer ergonomics: [Where could users get stuck?]
- Migration and compatibility: [How do existing clients and data transition?]
- Observability: [How would an operator detect and diagnose failure?]
- Long-term debt: [What becomes harder to change or maintain?]

## Alternatives Weighed

- [Alternative, who rejected it and the technical reason]
