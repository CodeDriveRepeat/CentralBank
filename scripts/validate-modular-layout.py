#!/usr/bin/env python3
"""Reject retired research entrypoints in the active modular implementation."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
retired = ["contracts/src/DigitalToken.sol", "contracts/src/interfaces/IDigitalToken.sol",
           "contracts/script/DeployCentralBank.s.sol", "scripts/lab-mvp-smoke-v2.sh",
           "scripts/lab-mvp-smoke-v2.ps1"]
errors = [f"Retired entrypoint remains: {name}" for name in retired if (root / name).exists()]
legacy = re.compile(r"\b(?:PROTOCOL_STACK|CONTRACT_DIGITAL_TOKEN|CONTRACT_[A-Z_]+_V2|DigitalTokenABI|IDigitalToken|requireV1)\b|config\.protocolStack|DeployCentralBank\.s\.sol|lab-mvp-smoke-v2|\.env\.lab\.v2")
for folder in ["api/src", "contracts/src", "contracts/script", "scripts", "deploy/opentofu", "deploy/kubernetes", ".github/workflows"]:
    for file in (root / folder).rglob("*"):
        if file.is_file() and file.suffix in {".ts", ".sol", ".sh", ".ps1", ".mjs", ".tf", ".yaml", ".yml"}:
            if legacy.search(file.read_text()):
                errors.append(f"Retired wiring remains: {file.relative_to(root)}")
if errors:
    raise SystemExit("\n".join(errors))
print("Single modular implementation: no retired entrypoints or stack selectors.")
