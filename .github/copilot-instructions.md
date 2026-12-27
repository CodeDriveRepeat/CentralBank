# CentralBank — Copilot adapter

Read and follow [AGENTS.md](../AGENTS.md), the shared repository instructions. It defines product naming, integration paths, security and payment boundaries, commands, expert-role routing and evidence requirements. Do not maintain a second copy of those rules here.

Select the relevant role and linked skill from its expert-role table. Follow the [shared review contract](../.agents/review.md) for review tasks. Report actual source and runtime evidence, including skipped or unavailable checks.

For instruction changes, run `python3 scripts/validate-agent-guidance.py`. The integrity workflow validates the shared entrypoint, editor adapter, role/skill links and skill frontmatter; it does not grant approvals or certify the implementation. Repository review and branch protection remain GitHub settings controlled by maintainers.
