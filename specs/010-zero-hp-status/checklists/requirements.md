# Specification Quality Checklist: Dropping to 0 HP and Status

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-31
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- All items pass after two validation rounds. The first round fixed three issues: the undo limit ("at least 10" against exactly 10 in the scenario), the two-tap limit for crit damage, and no way to overrule an outright death.
- "Current Experience" comes from the roadmap's play review and from reading the code. The app wasn't run for this spec.
- Screen sizes, JSON and PDF are named because players meet them in the app, not as design choices.
- Settled with the user: exhaustion follows the 2024 rules.
- Settled by assumption, using the roadmap's suggestions, and worth a look in `/speckit-clarify`: undo covers the last 10 changes until a reload, and a long rest lowers exhaustion by one level and clears no other condition.
- Settled by assumption without a suggestion in the roadmap: 2024 reminders for all conditions, a failure even when temporary HP absorbs all the damage at 0 HP, and sharing death saves like other rolls.
- Added beyond the roadmap: marking death saves and stability by hand, and undo for sorcery points and death saves.
- Corrected while planning: becoming stable clears both counts, as the rules say, and the undo list lasts while the sheet is open.
