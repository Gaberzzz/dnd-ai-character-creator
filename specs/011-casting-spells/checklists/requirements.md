# Specification Quality Checklist: Casting Spells

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2027-01-01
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

- Both open questions of roadmap phase 4 use the roadmap's suggested answers, listed under Assumptions.
- FR-012 and FR-013 go slightly beyond the roadmap's list. Casting can't offer a spell's rolls while known damage has no button and damage dice are offered as healing.
- The concentration DC limit, cantrip growth, conditions and higher slots on older characters were settled in `/speckit-clarify` on 2027-01-01.
- Items marked incomplete require spec updates before `/speckit-clarify` or `/speckit-plan`
