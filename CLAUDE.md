# Project instructions
- Build an independent fitness ecosystem, inspired by the functionality of Hevy and Cronometer, not their proprietary designs or content.
- Current stage: Web v1 implementation approved by alex on 28 Nov 2026 (personal, single-user web app first; iOS/Android later). Build release by release (see docs/DECISIONS.md); anything beyond the approved Web v1 scope still needs explicit approval.
- Read docs/planning/MASTER_GAMEPLAN.md, docs/planning/BRAND_GUIDELINES.md and docs/DECISIONS.md. Preserve the approved primary logo.
- Maintain a decision registry separating approved, proposed and unresolved items. Never silently remove approved scope.
- For each system specify requirements, user flows, screens, business rules, data models, API contracts, permissions, offline behavior, edge cases and acceptance tests.
- Ask for approval on major product decisions; document assumptions and dependencies.
- Protect private health information; never expose server secrets in clients. AI suggestions must distinguish estimates from facts and require confirmation for changes to goals or plans. Do not diagnose or encourage unsafe training or nutrition.
- Verify third-party licenses, API access, costs and platform requirements before implementation. Do not copy proprietary exercise media or food databases.
- Once coding is authorized, use version control, incremental releases, migrations and automated tests. Preserve existing functionality; do not claim untested features work.
