import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const originalEnv = { ...process.env };
const contracts = ['PERMISSIONING', 'WALLET_REGISTRY', 'TOKEN_LEDGER', 'CONDITIONAL_PAYMENTS', 'MINT_BURN_CONTROLLER', 'ESCROW_CONTROLLER', 'WATERFALL_CONTROLLER', 'SANCTIONS_POLICY', 'EMERGENCY_POLICY', 'HOLDING_LIMIT_POLICY'];
beforeEach(() => {
  vi.resetModules(); process.env = { ...originalEnv };
  for (const name of Object.keys(process.env)) {
    if (/^(CONTRACT_|BLOCKCHAIN_|JWT_|SIGNER_|MTLS_|CENTRALBANK_DEV_FIXTURES|ALLOW_DEMO_IDENTITIES|CORS_)/.test(name)) delete process.env[name];
  }
});
afterEach(() => { process.env = { ...originalEnv }; vi.resetModules(); });
function production() {
  Object.assign(process.env, {
    NODE_ENV: 'production', BLOCKCHAIN_RPC_URL: 'https://rpc.example.invalid', BLOCKCHAIN_CHAIN_ID: '1',
    SIGNER_BACKEND: 'kms', SIGNER_KMS_KEY_ID: 'arn:aws:kms:eu-central-1:000000000000:key/test',
    JWT_SECRET: 'production-fixture-secret-long-enough', JWT_ISSUER: 'fixture-issuer', JWT_AUDIENCE: 'fixture-audience',
    CORS_ORIGIN: 'https://dashboard.example.invalid', ALLOW_DEMO_IDENTITIES: 'false', MTLS_ENABLED: 'true',
    MTLS_TRUSTED_INGRESS_CIDRS: '10.0.0.0/8', MTLS_INGRESS_TOKEN: 'x'.repeat(32),
  });
  contracts.forEach((name, i) => { process.env[`CONTRACT_${name}`] = `0x${(i + 1).toString(16).repeat(40)}`; });
}
describe('sole modular configuration fail-closed behavior', () => {
  it.each(['staging', 'production', 'development'])('rejects incomplete real configuration in %s', async nodeEnv => {
    process.env.NODE_ENV = nodeEnv;
    await expect(import('../src/config/index.js')).rejects.toThrow('Invalid configuration');
  });
  it('provides isolated test fixtures without a protocol selector or legacy address fields', async () => {
    process.env.NODE_ENV = 'test';
    const { config } = await import('../src/config/index.js');
    expect(config.contracts.tokenLedger).toMatch(/^0x/);
    expect(config).not.toHaveProperty('protocolStack'); expect(config).not.toHaveProperty('contractsV2');
    expect(config.contracts).not.toHaveProperty('digitalToken');
  });
  it('permits explicitly requested development fixtures', async () => {
    process.env.NODE_ENV = 'development'; process.env.CENTRALBANK_DEV_FIXTURES = 'true';
    const { config } = await import('../src/config/index.js'); expect(config.blockchain.chainId).toBe(31337);
  });
  it('loads all required modular addresses with fail-closed production identity and signer configuration', async () => {
    production(); const { config } = await import('../src/config/index.js');
    expect(Object.keys(config.contracts)).toHaveLength(10);
    expect(config.blockchain.signerBackend).toBe('kms'); expect(config.mtls.enabled).toBe(true); expect(config.allowDemoIdentities).toBe(false);
  });
  it.each(contracts)('requires deployed address CONTRACT_%s', async name => {
    production(); delete process.env[`CONTRACT_${name}`];
    await expect(import('../src/config/index.js')).rejects.toThrow('Invalid configuration');
  });
  it('rejects zero contract addresses', async () => {
    production(); process.env.CONTRACT_TOKEN_LEDGER = `0x${'0'.repeat(40)}`;
    await expect(import('../src/config/index.js')).rejects.toThrow('Invalid configuration');
  });
  it.each(['operator', 'emergency'])('rejects raw %s signing material in production', async key => {
    production();
    if (key === 'operator') process.env.SIGNER_BACKEND = 'env';
    process.env[key === 'operator' ? 'BLOCKCHAIN_OPERATOR_PRIVATE_KEY' : 'BLOCKCHAIN_EMERGENCY_PRIVATE_KEY'] = `0x${'1'.repeat(64)}`;
    await expect(import('../src/config/index.js')).rejects.toThrow('Invalid configuration');
  });
  it('requires trusted ingress when institutional mTLS is enabled', async () => {
    production(); process.env.MTLS_TRUSTED_INGRESS_CIDRS = '';
    await expect(import('../src/config/index.js')).rejects.toThrow('Invalid configuration');
  });
  it('does not coerce false strings to enabled security/demo flags', async () => {
    process.env.NODE_ENV = 'test'; process.env.CORS_CREDENTIALS = 'false'; process.env.ENABLE_API_DOCS = 'false'; process.env.ALLOW_DEMO_IDENTITIES = 'false';
    const { config } = await import('../src/config/index.js');
    expect(config.cors.credentials).toBe(false); expect(config.enableApiDocs).toBe(false); expect(config.allowDemoIdentities).toBe(false);
  });
});
