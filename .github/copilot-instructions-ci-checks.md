# Agent guidance integrity

[AGENTS.md](../AGENTS.md) owns shared project rules. [copilot-instructions.md](copilot-instructions.md) is the editor adapter; `.agents/roles/` contains review briefs and `.agents/skills/` contains skill entrypoints.

Run `python3 scripts/validate-agent-guidance.py` and `python3 scripts/validate-agent-guidance.py --self-test` from the repository root. The [workflow](workflows/copilot-instructions-integrity.yml) runs the same structural check in CI. It checks required entrypoints, relative Markdown links, matching skill names and descriptions, and links back to project authority. It does not infer safety from banned words or from repeated policy slogans.

This check does not approve a policy change, enforce CODEOWNERS/branch protection, establish live skill auto-discovery, or certify security or compliance. Maintainers review changes through the repository's normal PR process.
