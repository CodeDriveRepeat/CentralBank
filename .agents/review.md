# Shared review contract

[AGENTS.md](../AGENTS.md) remains authoritative. Read the selected role and skill, inspect the actual checkout, and record the reviewed commit plus dirty state. Stay within the assigned scope; trace cross-component callers where needed. Review is read-only unless the user separately authorizes implementation. Local test artifacts are allowed; do not alter production systems or use real funds, identities or secrets.

For each supported finding, give a stable ID, severity, affected path and line(s), concrete trigger, observed behavior, impact, recommended correction and regression check. Mark it **confirmed**, **source-confirmed, runtime untested**, or **needs validation**. Give a functional owner role, not an invented assignee. Distinguish a documented production gate from an undisclosed defect; do not repackage the same issue as multiple findings.

Severities describe impact: critical = direct broad loss/compromise; high = material custody/access/integrity failure; medium = bounded correctness/operational failure; low = limited usability/documentation concern. Explain reachability and preconditions. An unmounted demonstration is not a reachable production gateway. AI reviewer roles do not constitute an external audit or certification.

Include what was inspected, exact commands and outcomes, failures, skipped checks and open questions. Name source-only inference explicitly. For secure implementation reviews, check established-library use, trust boundaries, functional correctness and interoperability; do not attempt cryptanalysis or invent cryptographic constructions.

Consolidate requested multi-role reviews in `docs/reviews/YYYY-MM-DD-expert-review.md`. Prioritize findings and retain owner, proposed remediation, verification needed and status through closure. Do not label an issue fixed until implementation and regression evidence exist. Reviewers may report no findings for their scope; do not invent issues to fill a quota.
