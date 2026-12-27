"""Runtime state-transition checks with isolated command stubs; no ledger or deployment."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

RUNTIME = Path(__file__).resolve().parents[1]

class RuntimeTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.state = self.root / 'state'
        self.state.mkdir()
        self.bin = self.root / 'bin'
        self.bin.mkdir()
        self.source = self.root / 'source'
        (self.source / 'scripts').mkdir(parents=True)
        (self.source / 'api').mkdir()
        self.calls = self.root / 'calls'
        self.env = dict(os.environ, STATE_DIRECTORY=str(self.state), CENTRALBANK_SOURCE=str(self.source),
                        PATH=str(self.bin) + ':' + os.environ['PATH'], CALLS=str(self.calls), CODE_CALLS=str(self.root / 'code-calls'))
        self.stub('anvil', 'printf "%s\\n" "$*" >> "$CALLS"\n')
        self.stub('cast', 'if [[ "$1" == chain-id ]]; then echo "${TEST_CHAIN:-31337}"; else echo "$2" >> "$CODE_CALLS"; echo "${TEST_CODE:-0x6000}"; fi\n')
        config = 'BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545\nBLOCKCHAIN_CHAIN_ID=31337\nJWT_SECRET=known-lab-secret\nCORS_ORIGIN=old\n'
        for index, key in enumerate(['PERMISSIONING', 'WALLET_REGISTRY', 'CONDITIONAL_PAYMENTS', 'TOKEN_LEDGER', 'MINT_BURN_CONTROLLER', 'ESCROW_CONTROLLER', 'WATERFALL_CONTROLLER', 'SANCTIONS_POLICY', 'EMERGENCY_POLICY', 'HOLDING_LIMIT_POLICY'], 1):
            config += f'CONTRACT_{key}=0x{index:040x}\n'
        self.config = config
        (self.source / 'fixture.env').write_text(config)
        (self.source / 'scripts/lab-mvp-smoke.sh').write_text(
            'set -e\necho deploy >> "$CALLS"\n[[ "${TEST_DEPLOY_FAIL:-0}" != 1 ]]\ncp fixture.env api/.env.lab\n')

    def stub(self, name, text):
        target = self.bin / name
        target.write_text('#!/usr/bin/env bash\nset -e\n' + text)
        target.chmod(0o755)

    def run_script(self, name, success=True):
        result = subprocess.run(['bash', str(RUNTIME / name)], env=self.env, capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result

    def test_ledger_first_boot_and_explicit_restart(self):
        self.run_script('ledger.sh')
        first = self.calls.read_text()
        self.assertIn('--dump-state', first)
        self.assertIn('--state-interval 1', first)
        self.assertNotIn('--load-state', first)
        (self.state / 'ledger-state.json').write_text('{"snapshot":true}')
        self.run_script('ledger.sh')
        self.assertIn('--load-state', self.calls.read_text().splitlines()[-1])

    def test_interrupted_first_start_and_missing_snapshot_never_create_new_chain(self):
        self.run_script('ledger.sh')
        self.run_script('ledger.sh', success=False)
        self.assertEqual(len(self.calls.read_text().splitlines()), 1)
        (self.state / 'ledger-state.json').touch()
        self.run_script('ledger.sh', success=False)
        self.assertEqual(len(self.calls.read_text().splitlines()), 1)

    def test_untracked_snapshot_fails_closed(self):
        (self.state / 'ledger-state.json').write_text('{}')
        self.run_script('ledger.sh', success=False)
        self.assertFalse(self.calls.exists())

    def test_initialize_once_and_verify_retained_contracts(self):
        self.run_script('initialize.sh')
        env = (self.state / 'api.env').read_text()
        self.assertIn('CORS_ORIGIN=http://localhost:8080', env)
        self.assertNotIn('known-lab-secret', env)
        self.assertEqual((self.state / 'api.env').stat().st_mode & 0o777, 0o600)
        self.run_script('initialize.sh')
        self.assertEqual(self.calls.read_text().splitlines(), ['deploy'])
        self.assertEqual((self.state / 'api.env').read_text(), env)
        code_calls = (self.root / 'code-calls').read_text().splitlines()
        self.assertEqual(len(code_calls), 20)
        self.assertEqual(len(set(code_calls)), 10)

    def test_uncertain_deployment_cannot_redeploy(self):
        self.env['TEST_DEPLOY_FAIL'] = '1'
        self.run_script('initialize.sh', success=False)
        self.env.pop('TEST_DEPLOY_FAIL')
        self.run_script('initialize.sh', success=False)
        self.assertEqual(self.calls.read_text().splitlines(), ['deploy'])
        self.assertFalse((self.state / 'api.env').exists())

    def test_missing_retained_contract_or_wrong_chain_never_redeploys(self):
        (self.state / 'api.env').write_text(self.config)
        self.env['TEST_CODE'] = '0x'
        self.run_script('initialize.sh', success=False)
        self.env['TEST_CODE'] = '0x6000'
        self.env['TEST_CHAIN'] = '1'
        self.run_script('initialize.sh', success=False)
        self.assertFalse(self.calls.exists())

    def test_retained_remote_rpc_or_duplicate_binding_fails_without_redeploy(self):
        for suffix in ['BLOCKCHAIN_RPC_URL=http://remote.invalid:8545\n', 'BLOCKCHAIN_CHAIN_ID=1\n']:
            (self.state / 'api.env').write_text(self.config + suffix)
            self.run_script('initialize.sh', success=False)
        self.assertFalse(self.calls.exists())

    def test_retired_research_environment_cannot_be_reused(self):
        old = self.config.replace('CONTRACT_TOKEN_LEDGER=', 'CONTRACT_DIGITAL_TOKEN=')
        (self.state / 'api.env').write_text(old)
        self.run_script('initialize.sh', success=False)
        self.assertFalse(self.calls.exists())
        self.assertEqual((self.state / 'api.env').read_text(), old)

    def test_smoke_cannot_spawn_fallback_ledger(self):
        (self.source / 'scripts/lab-mvp-smoke.sh').write_text('set -e\necho deploy >> "$CALLS"\nanvil --port 8545\n')
        self.run_script('initialize.sh', success=False)
        self.assertEqual(self.calls.read_text().splitlines(), ['deploy'])
        self.run_script('initialize.sh', success=False)
        self.assertEqual(self.calls.read_text().splitlines(), ['deploy'])

if __name__ == '__main__':
    unittest.main()
