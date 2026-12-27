/** Actual modular contract calldata/enum integration, explicitly gated to a disposable loopback deployment. */
import { afterAll, describe, expect, it } from 'vitest';
import { ethers } from 'ethers';
import { WalletRegistryABI, TokenLedgerV2ABI, MintBurnControllerV2ABI, EscrowControllerV2ABI, EmergencyPolicyV2ABI, SanctionsPolicyV2ABI, WaterfallControllerV2ABI, ConditionalPaymentsABI, WalletType } from '../src/services/abi.js';
const rpcUrl = process.env.CENTRALBANK_INTEGRATION_RPC_URL;
const envNames = ['WALLET_REGISTRY', 'TOKEN_LEDGER', 'MINT_BURN_CONTROLLER', 'ESCROW_CONTROLLER', 'EMERGENCY_POLICY', 'SANCTIONS_POLICY', 'WATERFALL_CONTROLLER', 'CONDITIONAL_PAYMENTS'];
const configured = Boolean(rpcUrl && envNames.every(name => process.env[`CONTRACT_${name}`]));
let provider: ethers.JsonRpcProvider | undefined;
afterAll(() => provider?.destroy());

describe.skipIf(!configured)('sole modular gateway ABI against deployed contracts', () => {
  it('preserves registry, mint/burn, payer custody, escrow, waterfall, conditional payment and dual-control behavior', async () => {
    const url = new URL(rpcUrl!);
    expect(url.protocol).toBe('http:'); expect(['127.0.0.1', 'localhost']).toContain(url.hostname);
    provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { cacheTimeout: -1 });
    expect((await provider.getNetwork()).chainId).toBe(31337n);
    const operator = await provider.getSigner(0), emergencyAuthority = await provider.getSigner(1);
    const deployed = (name: string, abi: readonly string[]) => new ethers.Contract(process.env[`CONTRACT_${name}`]!, abi, operator);
    for (const name of envNames) expect(await provider.getCode(process.env[`CONTRACT_${name}`]!)).not.toBe('0x');
    const registry = deployed('WALLET_REGISTRY', WalletRegistryABI), ledger = deployed('TOKEN_LEDGER', TokenLedgerV2ABI);
    const mintBurn = deployed('MINT_BURN_CONTROLLER', MintBurnControllerV2ABI), escrow = deployed('ESCROW_CONTROLLER', EscrowControllerV2ABI);
    const emergency = deployed('EMERGENCY_POLICY', EmergencyPolicyV2ABI), sanctions = deployed('SANCTIONS_POLICY', SanctionsPolicyV2ABI);
    const waterfall = deployed('WATERFALL_CONTROLLER', WaterfallControllerV2ABI), payments = deployed('CONDITIONAL_PAYMENTS', ConditionalPaymentsABI);
    const key = (name: string) => ethers.keccak256(ethers.toUtf8Bytes(name + ethers.hexlify(ethers.randomBytes(8))));
    const bank = ethers.Wallet.createRandom().address, holder = ethers.Wallet.createRandom().connect(provider);
    const funder = await provider.getSigner(5);
    await (await funder.sendTransaction({ to: holder.address, value: ethers.parseEther('1') })).wait();
    await (await registry.getFunction('registerWallet')(bank, WalletType.BANK, ethers.ZeroAddress, key('kyc-bank'))).wait();
    await (await registry.getFunction('registerWallet')(holder.address, WalletType.INDIVIDUAL, bank, key('kyc-holder'))).wait();
    const info = await registry.getFunction('getWalletInfo')(holder.address);
    expect(Number(info.walletType)).toBe(WalletType.INDIVIDUAL); expect(info.isActive).toBe(true); expect(info.linkedBankAccount).toBe(bank);
    const supplyBefore = await ledger.getFunction('totalSupply')();
    const mintKey = key('mint');
    await (await mintBurn.getFunction('mint')(holder.address, 10000n, key('reference'), mintKey)).wait();
    expect(await ledger.getFunction('balanceOf')(holder.address)).toBe(10000n);
    await expect(mintBurn.getFunction('mint').staticCall(holder.address, 10000n, key('reference'), mintKey)).rejects.toThrow();
    const asHolder = ledger.connect(holder) as ethers.Contract;
    await expect(ledger.getFunction('transferFrom').staticCall(holder.address, bank, 100n)).rejects.toThrow();
    const operatorAddress = await operator.getAddress(), operatorBefore = await ledger.getFunction('balanceOf')(operatorAddress);
    await (await asHolder.getFunction('transfer')(bank, 100n)).wait();
    expect(await ledger.getFunction('balanceOf')(operatorAddress)).toBe(operatorBefore);
    await (await mintBurn.getFunction('burn')(holder.address, 50n, key('burn-ref'), key('burn'))).wait();
    expect(await ledger.getFunction('totalSupply')()).toBe(supplyBefore + 9950n);

    const created = await (await escrow.getFunction('createEscrow')(holder.address, bank, 500n, 0n, key('case'), ethers.ZeroHash, key('escrow'))).wait();
    const event = created.logs.map((log: ethers.Log) => { try { return escrow.interface.parseLog(log); } catch { return null; } }).find((entry: ethers.LogDescription | null) => entry?.name === 'EscrowCreated');
    expect(event).toBeTruthy(); const escrowId = event!.args.escrowId;
    const record = await escrow.getFunction('getEscrow')(escrowId);
    expect(record.source).toBe(holder.address); expect(record.beneficiary).toBe(bank); expect(Number(record.state)).toBe(1);
    await (await escrow.getFunction('releaseEscrow')(escrowId, key('release'))).wait();
    expect(Number((await escrow.getFunction('getEscrow')(escrowId)).state)).toBe(2);
    expect(await escrow.getFunction('activeEscrowBySource')(holder.address)).toBe(0n);

    await (await sanctions.getFunction('freezeAccount')(holder.address, key('sanction'))).wait();
    await expect(asHolder.getFunction('transfer').staticCall(bank, 1n)).rejects.toThrow();
    await (await sanctions.getFunction('unfreezeAccount')(holder.address)).wait();
    const asEmergency = emergency.connect(emergencyAuthority) as ethers.Contract;
    await (await asEmergency.getFunction('pauseTransfers')()).wait();
    expect(await emergency.getFunction('transfersPaused')()).toBe(true);
    await expect(asHolder.getFunction('transfer').staticCall(bank, 1n)).rejects.toThrow();
    await expect(mintBurn.getFunction('mint').staticCall(holder.address, 1n, key('paused-mint-ref'), key('paused-mint'))).rejects.toThrow();
    await expect(mintBurn.getFunction('burn').staticCall(holder.address, 1n, key('paused-burn-ref'), key('paused-burn'))).rejects.toThrow();
    expect(await ledger.getFunction('totalSupply')()).toBe(supplyBefore + 9950n);
    await (await emergency.getFunction('proposeUnpause')()).wait();
    expect(await emergency.getFunction('transfersPaused')()).toBe(true);
    await expect(emergency.getFunction('confirmUnpause').staticCall()).rejects.toThrow();
    await (await asEmergency.getFunction('confirmUnpause')()).wait();
    expect(await emergency.getFunction('transfersPaused')()).toBe(false);
    // Recovery restores issuance as well as transfers without changing supply in these simulations.
    await mintBurn.getFunction('mint').staticCall(holder.address, 1n, key('resume-mint-ref'), key('resume-mint'));
    await mintBurn.getFunction('burn').staticCall(holder.address, 1n, key('resume-burn-ref'), key('resume-burn'));
    expect(await ledger.getFunction('totalSupply')()).toBe(supplyBefore + 9950n);

    const asPayments = payments.connect(holder) as ethers.Contract;
    await (await asHolder.getFunction('approve')(payments.target, 200n)).wait();
    const proof = key('proof'), expiresAt = (await provider.getBlock('latest'))!.timestamp + 3600;
    const creation = await (await asPayments.getFunction('createConditionalPayment')(bank, 200n, 1, proof, expiresAt, operatorAddress, key('conditional'))).wait();
    const paymentEvent = creation.logs.map((log: ethers.Log) => { try { return payments.interface.parseLog(log); } catch { return null; } }).find((entry: ethers.LogDescription | null) => entry?.name === 'ConditionalPaymentCreated');
    expect(paymentEvent).toBeTruthy();
    await (await asPayments.getFunction('confirmDelivery')(paymentEvent!.args.paymentId, proof)).wait();
    expect(Number((await payments.getFunction('getPayment')(paymentEvent!.args.paymentId)).status)).toBe(1);
    await (await registry.getFunction('setCustomLimit')(holder.address, 1000n)).wait();
    await (await waterfall.getFunction('executeOverflowSweep')(holder.address, key('waterfall'))).wait();
    expect(await ledger.getFunction('balanceOf')(holder.address)).toBe(1000n);
    expect(await ledger.getFunction('totalSupply')()).toBe(supplyBefore + 9950n);
  }, 60000);
});
