# Spec Delta: [Capability Name]
<!-- Keep only applicable sections. For a new capability use Purpose and ADDED Requirements. -->

## Purpose

<!-- For new capabilities: 1-2 sentences (50+ characters) describing what this capability provides and why it exists. Omit for existing capabilities. -->
[Describe the purpose of this capability and the durable system boundary it governs.]

## ADDED Requirements

<!-- Requirements being introduced for the first time. Keep descriptions under 500 characters. Use SHALL or MUST. -->

### Requirement: [Requirement Name]
The system SHALL [concise observable behavior, input/output contract, or constraint].

#### Scenario: [Scenario Name]
- **WHEN** [trigger or input event occurs]
- **THEN** [expected observable system outcome]

## MODIFIED Requirements

<!-- Copy the full living requirement, including every scenario. Preserve its name and all unaffected content. Review intentional scenario changes explicitly. -->

### Requirement: [Existing Requirement Name]
The system SHALL [updated normative behavior].

#### Scenario: [Preserved or Updated Scenario Name]
- **WHEN** [trigger]
- **THEN** [outcome]

## REMOVED Requirements

<!-- Remove a whole requirement only. A scenario change belongs in the full MODIFIED block. -->

### Requirement: [Exact existing requirement name]
**Reason**: [Why this requirement is being removed]
**Migration**: [How consumers should transition]

## RENAMED Requirements

<!-- Header renames only without behavioral modification. -->
- FROM: `### Requirement: [Old Name]`
- TO: `### Requirement: [New Name]`
