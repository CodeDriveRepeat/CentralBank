const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const readline = require('node:readline');
const path = require('node:path');

// Real isolated child server with deterministic test-memory storage; no ledger or signature verifier.
describe('reconciliation HTTP ingest acceptance', { timeout: 15000 }, () => {
  let child;
  let base;
  let errors = '';
  before(async () => {
    child = spawn(process.execPath, ['--require', path.resolve(__dirname, 'fixtures/async-storage.cjs'), path.resolve(__dirname, '../index.js')], {
      env: { ...process.env, CENTRALBANK_ENV: 'test', PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr.on('data', chunk => { errors += chunk; });
    const lines = readline.createInterface({ input: child.stdout });
    for await (const line of lines) {
      const entry = JSON.parse(line);
      if (entry.event_type === 'service_listening') {
        base = `http://127.0.0.1:${entry.port}`;
        break;
      }
    }
    assert.ok(base, `child server did not become ready: ${errors}`);
  });
  after(async () => {
    if (!child || child.exitCode !== null) return;
    const exited = once(child, 'exit');
    const force = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.kill('SIGTERM');
    try {
      const [code, signal] = await exited;
      assert.equal(code, 0, `child shutdown error: ${errors}`);
      assert.equal(signal, null);
    } finally { clearTimeout(force); }
  });
  const post = async body => {
    const response = await fetch(`${base}/ingest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    return { status: response.status, data: await response.json() };
  };
  const stored = async () => (await (await fetch(`${base}/health`)).json()).storage.totalSequences;

  it('returns exact signed minor-unit totals/counts and never processes replayed sequences twice', async () => {
    const before = await stored();
    const batch = { device_id: 'http-device', wallet_id: 'http-wallet', transactions: [
      { sequence_number: 10, amount: 120, signature: 'opaque-lab-only' },
      { sequence_number: 11, amount: -20, signature: 'opaque-lab-only' },
    ] };
    const first = await post(JSON.stringify(batch));
    assert.equal(first.status, 200);
    assert.deepEqual(first.data.accepted, [10, 11]);
    assert.deepEqual(first.data.rejected, []);
    assert.equal(first.data.accepted_count, 2);
    assert.equal(first.data.rejected_count, 0);
    assert.equal(first.data.accepted_total_minor_units, 100);
    assert.equal(first.data.rejected_total_minor_units, 0);
    assert.equal(await stored(), before + 2);
    const replay = await post(JSON.stringify(batch));
    assert.equal(replay.status, 200);
    assert.deepEqual(replay.data.accepted, []);
    assert.equal(replay.data.rejected_count, 2);
    assert.equal(replay.data.accepted_count, 0);
    assert.equal(replay.data.accepted_total_minor_units, 0);
    assert.equal(replay.data.rejected_total_minor_units, 100);
    assert.ok(replay.data.rejected.every(tx => tx.reason === 'duplicate_sequence_number'));
    assert.equal(await stored(), before + 2);
  });

  it('serializes concurrent identical requests to a single processing effect', async () => {
    const before = await stored();
    const batch = JSON.stringify({ device_id: 'concurrent-device', wallet_id: 'concurrent-wallet', transactions: [
      { sequence_number: 20, amount: 90, signature: 'opaque-lab-only' },
    ] });
    const responses = await Promise.all(Array.from({ length: 8 }, () => post(batch)));
    assert.ok(responses.every(response => response.status === 200));
    assert.equal(responses.reduce((sum, response) => sum + response.data.accepted_count, 0), 1);
    assert.equal(responses.reduce((sum, response) => sum + response.data.rejected_count, 0), 7);
    assert.equal(responses.reduce((sum, response) => sum + response.data.accepted_total_minor_units, 0), 90);
    assert.equal(await stored(), before + 1);
  });

  it('returns 500 for internal SyntaxErrors and releases the ingest queue after failure', async () => {
    const broken = JSON.stringify({ device_id: 'syntax-error-fixture', wallet_id: 'wallet', transactions: [
      { sequence_number: 30, amount: 1, signature: 'opaque-lab-only' },
    ] });
    const result = await post(broken);
    assert.equal(result.status, 500);
    assert.equal(result.data.error, 'Internal server error');
    const recovered = await post(broken.replace('syntax-error-fixture', 'recovered-device'));
    assert.equal(recovered.status, 200);
    assert.equal(recovered.data.accepted_count, 1);
  });

  it('rejects duplicate entries within a batch, malformed JSON and null without mutation', async () => {
    const before = await stored();
    const duplicate = { device_id: 'invalid-device', wallet_id: 'invalid-wallet', transactions: [
      { sequence_number: 12, amount: 40, signature: 'opaque-lab-only' },
      { sequence_number: 12, amount: 50, signature: 'opaque-lab-only' },
    ] };
    const result = await post(JSON.stringify(duplicate));
    assert.equal(result.status, 400);
    assert.match(result.data.error, /Duplicate sequence number/);
    assert.equal((await post('{malformed')).status, 400);
    assert.equal((await post('null')).status, 400);
    assert.equal(await stored(), before);
  });
});
