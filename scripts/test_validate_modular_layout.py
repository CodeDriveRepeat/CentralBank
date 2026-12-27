"""Exercise layout guard failures without modifying the checkout."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

class LayoutTest(unittest.TestCase):
    def test_retired_paths_and_selectors_fail_but_http_version_is_preserved(self):
        for file, text, succeeds in [
            ("api/src/index.ts", "app.use('/api/v1', router)", True),
            ("api/src/config.ts", "const mode = process.env.PROTOCOL_STACK", False),
            ("contracts/src/DigitalToken.sol", "pragma solidity ^0.8.20;", False),
            (".github/workflows/check.yml", "forge script script/DeployCentralBank.s.sol", False),
            ("deploy/opentofu/boot.sh", "CONTRACT_TOKEN_LEDGER_V2=old", False),
        ]:
            with self.subTest(file=file), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                (root / "scripts").mkdir()
                shutil.copy(Path(__file__).with_name("validate-modular-layout.py"), root / "scripts")
                target = root / file
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(text)
                result = subprocess.run([sys.executable, str(root / "scripts/validate-modular-layout.py")], capture_output=True)
                self.assertEqual(result.returncode == 0, succeeds, result.stderr.decode())

if __name__ == "__main__":
    unittest.main()
