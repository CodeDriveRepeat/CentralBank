#!/usr/bin/env python3
"""Validate repository-local agent entrypoints and links without dependencies."""
import argparse
from pathlib import Path
import re
import tempfile


def validate(root: Path) -> list[str]:
    errors = []
    roles = sorted((root / '.agents/roles').glob('*.md'))
    skills = sorted((root / '.agents/skills').glob('*/SKILL.md'))
    required = [root / p for p in (
        'AGENTS.md', '.agents/review.md', '.github/copilot-instructions.md',
        '.github/copilot-instructions-ci-checks.md',
    )]
    if not roles:
        errors.append('No expert role briefs found')
    if not skills:
        errors.append('No repository skill entrypoints found')
    for file in required + roles + skills:
        label = file.relative_to(root)
        if not file.is_file():
            errors.append(f'{label}: missing file')
            continue
        text = file.read_text(encoding='utf-8')
        targets = []
        for target in re.findall(r'\[[^\]]*\]\(([^\s)]+)\)', text):
            if re.match(r'[a-zA-Z][a-zA-Z0-9+.-]*:', target) or target.startswith('#'):
                continue
            path = (file.parent / target.split('#', 1)[0]).resolve()
            if not path.is_relative_to(root):
                errors.append(f'{label}: link escapes repository: {target}')
            elif not path.exists():
                errors.append(f'{label}: broken link: {target}')
            targets.append(path)
        if file.name != 'AGENTS.md' and root / 'AGENTS.md' not in targets:
            errors.append(f'{label}: missing link to AGENTS.md authority')
        if file.name == 'SKILL.md':
            frontmatter = re.match(r'\A---\n(.*?)\n---(?:\n|$)', text, re.DOTALL)
            if not frontmatter:
                errors.append(f'{label}: missing YAML frontmatter')
                continue
            fields = dict(re.findall(r'^(name|description):\s*(.+)$', frontmatter[1], re.MULTILINE))
            if fields.get('name') != file.parent.name or not re.fullmatch(r'[a-z0-9-]{1,64}', fields.get('name', '')):
                errors.append(f'{label}: skill name must match its directory')
            if not fields.get('description', '').strip():
                errors.append(f'{label}: missing skill description')
            if not any(role in targets for role in roles):
                errors.append(f'{label}: missing role link')
        if file in roles and not any(skill in targets for skill in skills):
            errors.append(f'{label}: missing skill link')
    if (root / 'AGENTS.md').is_file():
        entrypoint = (root / 'AGENTS.md').read_text(encoding='utf-8')
        for file in roles + skills:
            if file.relative_to(root).as_posix() not in entrypoint:
                errors.append(f'AGENTS.md: missing routing link for {file.relative_to(root)}')
    return errors


def self_test():
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory).resolve()
        files = {
            'AGENTS.md': '[Role](.agents/roles/expert.md) [Skill](.agents/skills/example/SKILL.md)',
            '.agents/review.md': '[Authority](../AGENTS.md)',
            '.github/copilot-instructions.md': '[Authority](../AGENTS.md)',
            '.github/copilot-instructions-ci-checks.md': '[Authority](../AGENTS.md)',
            '.agents/roles/expert.md': '[Authority](../../AGENTS.md) [Skill](../skills/example/SKILL.md)',
            '.agents/skills/example/SKILL.md': '---\nname: example\ndescription: Review a component.\n---\n[Authority](../../../AGENTS.md) [Role](../../roles/expert.md)',
        }
        for name, text in files.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding='utf-8')
        assert not validate(root), validate(root)
        skill = root / '.agents/skills/example/SKILL.md'
        original = skill.read_text()
        skill.write_text(original.replace('name: example', 'name: mismatch'))
        assert any('skill name must match' in error for error in validate(root))
        skill.write_text(original.replace('../../../AGENTS.md', '../../../missing.md'))
        errors = validate(root)
        assert any('broken link' in error for error in errors)
        assert any('missing link to AGENTS.md' in error for error in errors)
        skill.write_text(original)
        (root / '.agents/roles/expert.md').unlink()
        assert any('No expert role' in error for error in validate(root))
    print('Agent guidance validator self-checks passed.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        problems = validate(Path(__file__).resolve().parents[1])
        for problem in problems:
            print(problem)
        if problems:
            raise SystemExit(1)
        print('Agent guidance entrypoints, links and skill metadata passed.')
