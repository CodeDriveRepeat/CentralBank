import { ethers, Contract, JsonRpcProvider } from 'ethers';
import crypto from 'crypto';
import { config } from '../config/index.js';
import { logger, logAuditEvent } from '../utils/logger.js';
import { BlockchainError, ValidationError, NotFoundError } from '../middleware/errors.js';
import { WalletRegistryABI, ConditionalPaymentsABI, PermissioningABI, TokenLedgerV2ABI, MintBurnControllerV2ABI, EscrowControllerV2ABI, WaterfallControllerV2ABI, SanctionsPolicyV2ABI, EmergencyPolicyV2ABI, HoldingLimitPolicyV2ABI, WalletType, ConditionType, PaymentStatus, } from './abi.js';
import { createSigner, type ManagedSigner } from './signer.js';
export { WalletType, ConditionType, PaymentStatus };
export const ROLES = {
    DEFAULT_ADMIN_ROLE: ethers.ZeroHash,
    MINTER_ROLE: ethers.keccak256(ethers.toUtf8Bytes('MINTER_ROLE')),
    BURNER_ROLE: ethers.keccak256(ethers.toUtf8Bytes('BURNER_ROLE')),
    PAUSER_ROLE: ethers.keccak256(ethers.toUtf8Bytes('PAUSER_ROLE')),
    REGISTRAR_ROLE: ethers.keccak256(ethers.toUtf8Bytes('REGISTRAR_ROLE')),
    WATERFALL_OPERATOR_ROLE: ethers.keccak256(ethers.toUtf8Bytes('WATERFALL_OPERATOR_ROLE')),
    EMERGENCY_ROLE: ethers.keccak256(ethers.toUtf8Bytes('EMERGENCY_ROLE')),
    ARBITER_ROLE: ethers.keccak256(ethers.toUtf8Bytes('ARBITER_ROLE')),
    CENTRAL_BANK_ROLE: ethers.keccak256(ethers.toUtf8Bytes('CENTRAL_BANK_ROLE')),
    STATE_BANK_ROLE: ethers.keccak256(ethers.toUtf8Bytes('STATE_BANK_ROLE')),
    LOCAL_BANK_ROLE: ethers.keccak256(ethers.toUtf8Bytes('LOCAL_BANK_ROLE')),
    PSP_ROLE: ethers.keccak256(ethers.toUtf8Bytes('PSP_ROLE')),
    MERCHANT_ROLE: ethers.keccak256(ethers.toUtf8Bytes('MERCHANT_ROLE')),
    WALLET_HOLDER_ROLE: ethers.keccak256(ethers.toUtf8Bytes('WALLET_HOLDER_ROLE')),
} as const;
type EBig = {
    toString(): string;
    toNumber?: () => number;
};
type WalletInfo = {
    walletType: number | EBig;
    linkedBankAccount: string;
    customLimit: EBig;
    registrationTime: EBig;
    isActive: boolean;
    kycHash: string;
};
type PaymentInfo = {
    paymentId: string;
    payer: string;
    payee: string;
    amount: EBig;
    conditionType: number | EBig;
    conditionData: string;
    createdAt: EBig;
    expiresAt: EBig;
    status: number | EBig;
    arbiter: string;
};
/**
 * BlockchainService: Orchestrates interactions with the CentralBank smart contracts.
 *
 * FINANCIAL SYSTEM SAFETY REQUIREMENTS:
 * 1. No Fail-Open: If a security or policy check cannot be completed, block the transaction.
 * 2. Explicit Failure: Catch, log, and rethrow explicit BlockchainError values.
 * 3. Integrity Protection: Verify transaction receipts for success.
 * 4. Schema Enforcement: Validate contract return data against expected types.
 */
class BlockchainService {
    private provider: JsonRpcProvider;
    private managedSigner?: ManagedSigner;
    private emergencySigner?: ManagedSigner;
    private operatorAddress = '';
    private contracts?: {
        walletRegistry: Contract;
        conditionalPayments: Contract;
        permissioning: Contract;
        tokenLedger: Contract;
        mintBurn: Contract;
        escrow: Contract;
        waterfall: Contract;
        sanctions: Contract;
        emergency: Contract;
        holdingLimit: Contract;
    };
    private initialized = false;
    constructor() {
        this.provider = new JsonRpcProvider(config.blockchain.rpcUrl);
    }
    private bound() {
        if (!this.contracts) {
            throw new BlockchainError('Blockchain service has not been initialized');
        }
        return this.contracts;
    }
    private get _walletRegistry(): Contract { return this.bound().walletRegistry; }
    private get _conditionalPayments(): Contract { return this.bound().conditionalPayments; }
    private get _permissioning(): Contract { return this.bound().permissioning; }
    private get _tokenLedger(): Contract { return this.bound().tokenLedger; }
    private get _mintBurn(): Contract { return this.bound().mintBurn; }
    private get _escrow(): Contract { return this.bound().escrow; }
    private get _waterfall(): Contract { return this.bound().waterfall; }
    private get _sanctions(): Contract { return this.bound().sanctions; }
    private get _emergency(): Contract { return this.bound().emergency; }
    private get _holdingLimit(): Contract { return this.bound().holdingLimit; }
    async initialize(): Promise<void> {
        if (this.initialized)
            return;
        try {
            const permitsLocalKeys = config.nodeEnv === 'development' || config.nodeEnv === 'test';
            this.managedSigner = await createSigner(this.provider, {
                backend: config.blockchain.signerBackend,
                privateKey: config.blockchain.operatorPrivateKey,
                kmsKeyId: config.blockchain.kmsKeyId,
                permitsLocalKeys,
            });
            this.operatorAddress = await this.managedSigner.getAddress();
            const emergencyKey = config.blockchain.emergencyPrivateKey;
            if (emergencyKey) {
                this.emergencySigner = await createSigner(this.provider, {
                    backend: 'env',
                    privateKey: emergencyKey,
                    permitsLocalKeys,
                });
            }
            const signer = this.managedSigner.signer;
            this.contracts = {
                walletRegistry: new Contract(config.contracts.walletRegistry, WalletRegistryABI, signer),
                conditionalPayments: new Contract(config.contracts.conditionalPayments, ConditionalPaymentsABI, signer),
                permissioning: new Contract(config.contracts.permissioning, PermissioningABI, signer),
                tokenLedger: new Contract(config.contracts.tokenLedger, TokenLedgerV2ABI, signer),
                mintBurn: new Contract(config.contracts.mintBurnController, MintBurnControllerV2ABI, signer),
                escrow: new Contract(config.contracts.escrowController, EscrowControllerV2ABI, signer),
                waterfall: new Contract(config.contracts.waterfallController, WaterfallControllerV2ABI, signer),
                sanctions: new Contract(config.contracts.sanctionsPolicy, SanctionsPolicyV2ABI, signer),
                emergency: new Contract(config.contracts.emergencyPolicy, EmergencyPolicyV2ABI, signer),
                holdingLimit: new Contract(config.contracts.holdingLimitPolicy, HoldingLimitPolicyV2ABI, signer),
            };
            if (this.emergencySigner && (await this.emergencySigner.getAddress()).toLowerCase() === this.operatorAddress.toLowerCase()) {
                throw new BlockchainError('Emergency confirmation requires a distinct signer');
            }
            for (const [name, address] of Object.entries(config.contracts)) {
                if (await this.provider.getCode(address) === '0x')
                    throw new BlockchainError(`Configured ${name} has no deployed code`);
            }
            const network = await this.provider.getNetwork();
            const blockNumber = await this.provider.getBlockNumber();
            if (network.chainId !== BigInt(config.blockchain.chainId)) {
                throw new BlockchainError(`Connected chain ${network.chainId} does not match configured chain ${config.blockchain.chainId}`);
            }
            logger.info('BLOCKCHAIN_SERVICE', 'RESOURCE_CREATED', {
                chainId: network.chainId.toString(),
                blockNumber,
                resourceId: this.operatorAddress,
                implementation: 'modular',
            });
            this.initialized = true;
        }
        catch (error) {
            logger.error('BLOCKCHAIN_SERVICE', 'INTERNAL_SERVER_ERROR', {
                errorCode: 'BLOCKCHAIN_INIT_FAILED',
                details: { errorType: error instanceof Error ? error.name : 'unknown' },
            });
            if (error instanceof BlockchainError)
                throw error;
            throw new BlockchainError('Failed to connect to blockchain');
        }
    }
    private async _callWalletRegistryGetWalletInfo(wallet: string): Promise<WalletInfo> {
        const func = this._walletRegistry.getFunction('getWalletInfo');
        if (!func)
            throw new BlockchainError('Contract method getWalletInfo not available');
        const info = await func(wallet);
        return info as unknown as WalletInfo;
    }
    private async _callWalletRegistryIsRegistered(wallet: string): Promise<boolean> {
        const func = this._walletRegistry.getFunction('isRegistered');
        if (!func)
            throw new BlockchainError('Contract method isRegistered not available');
        return await func(wallet) as boolean;
    }
    private async _callTokenBalanceOf(address: string): Promise<EBig> {
        const token = this._tokenLedger;
        const func = token.getFunction('balanceOf');
        if (!func)
            throw new BlockchainError('Contract method balanceOf not available');
        const bal = await func(address);
        return bal as unknown as EBig;
    }
    private async _callTokenTotalSupply(): Promise<EBig> {
        const token = this._tokenLedger;
        const func = token.getFunction('totalSupply');
        if (!func)
            throw new BlockchainError('Contract method totalSupply not available');
        const s = await func();
        return s as unknown as EBig;
    }
    private async _callTokenPaused(): Promise<boolean> {
        const func = this._emergency.getFunction('transfersPaused');
        if (!func)
            throw new BlockchainError('Contract method transfersPaused not available');
        return await func() as boolean;
    }
    private async _callGetPayment(paymentId: string): Promise<PaymentInfo> {
        const func = this._conditionalPayments.getFunction('getPayment');
        if (!func)
            throw new BlockchainError('Contract method getPayment not available');
        const p = await func(paymentId);
        return p as unknown as PaymentInfo;
    }
    private async _callHasRole(role: string, account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('hasRole');
        if (!func)
            throw new BlockchainError('Contract method hasRole not available');
        return await func(role, account) as boolean;
    }
    private _toBytes32Key(key: string): string {
        if (/^0x[a-fA-F0-9]{64}$/.test(key))
            return key;
        return ethers.keccak256(ethers.toUtf8Bytes(key));
    }
    private _toNumber(value: number | EBig): number {
        if (typeof value === 'number')
            return value;
        if (value && typeof value.toNumber === 'function')
            return value.toNumber();
        return Number(value.toString());
    }
    private async executeTransaction(contract: Contract, method: string, args: unknown[], options: {
        gasLimit?: bigint;
        correlationId?: string;
        userId?: string;
        operation?: string;
        signer?: ManagedSigner;
    } = {}): Promise<{
        txHash: string;
        blockNumber: number;
        receipt: ethers.TransactionReceipt;
    }> {
        const startTime = Date.now();
        const correlationId = options.correlationId || crypto.randomUUID();
        try {
            await logAuditEvent({
                action: 'TRANSACTION_INITIATED',
                actor: options.userId || 'system',
                resource: 'blockchain',
                resourceId: correlationId,
                details: {
                    operation: options.operation || method,
                    contract: contract.target.toString(),
                    method,
                    args: JSON.stringify(args, (_, v) => typeof v === 'bigint' ? v.toString() : v),
                    gasLimit: options.gasLimit?.toString(),
                },
                result: 'success',
            });
            const signer = options.signer ?? this.managedSigner;
            if (!signer)
                throw new BlockchainError('Blockchain service has not been initialized');
            const connected = contract.connect(signer.signer) as Contract;
            const func = connected.getFunction(method);
            if (!func) {
                throw new BlockchainError(`Contract method ${method} not found`);
            }
            const overrides: {
                gasLimit?: bigint;
            } = {};
            if (options.gasLimit)
                overrides.gasLimit = options.gasLimit;
            const receipt = await signer.runExclusive(async () => {
                try {
                    const tx = await func(...args, overrides);
                    return await tx.wait(config.blockchain.confirmations);
                }
                catch (sendError) {
                    signer.reset();
                    throw sendError;
                }
            });
            if (!receipt) {
                throw new BlockchainError('Transaction receipt is null');
            }
            if (receipt.status === 0) {
                throw new BlockchainError('Transaction reverted on-chain', { txHash: receipt.hash });
            }
            const duration = Date.now() - startTime;
            await logAuditEvent({
                action: 'TRANSACTION_COMPLETED',
                actor: options.userId || 'system',
                resource: 'blockchain',
                resourceId: correlationId,
                details: {
                    operation: options.operation || method,
                    contract: contract.target.toString(),
                    method,
                    args: JSON.stringify(args, (_, v) => typeof v === 'bigint' ? v.toString() : v),
                    txHash: receipt.hash,
                    blockNumber: receipt.blockNumber,
                    gasUsed: receipt.gasUsed.toString(),
                    duration,
                    status: 'success',
                },
                result: 'success',
            });
            return {
                txHash: receipt.hash,
                blockNumber: receipt.blockNumber,
                receipt,
            };
        }
        catch (error: unknown) {
            const duration = Date.now() - startTime;
            const err = error as Error & {
                reason?: string;
                code?: string;
            };
            await logAuditEvent({
                action: 'TRANSACTION_FAILED',
                actor: options.userId || 'system',
                resource: 'blockchain',
                resourceId: correlationId,
                details: {
                    operation: options.operation || method,
                    contract: contract.target.toString(),
                    method,
                    args: JSON.stringify(args, (_, v) => typeof v === 'bigint' ? v.toString() : v),
                    error: err.message,
                    reason: err.reason,
                    code: err.code,
                    duration,
                    status: 'failed',
                },
                result: 'failure',
                errorMessage: err.message,
            });
            logger.error('BLOCKCHAIN_SERVICE', 'TRANSACTION_SUBMITTED', {
                correlationId,
                method,
                errorCode: err.code,
                reason: err.reason,
            });
            if (err.reason?.includes('insufficient funds')) {
                throw new BlockchainError('Insufficient funds for transaction');
            }
            if (err.reason?.includes('exceeds holding limit')) {
                throw new BlockchainError('Transfer would exceed holding limit');
            }
            if (err.reason?.includes('not registered')) {
                throw new BlockchainError('Wallet is not registered');
            }
            if (err.reason?.includes('not active')) {
                throw new BlockchainError('Wallet is not active');
            }
            if (err.code === 'ACTION_REJECTED') {
                throw new BlockchainError('Transaction was rejected');
            }
            throw new BlockchainError(`Transaction failed: ${err.reason || err.message}`, err);
        }
    }
    async registerWallet(wallet: string, walletType: WalletType, linkedBank: string, kycHash: string, correlationId?: string, userId?: string) {
        if (walletType !== WalletType.PSP && walletType !== WalletType.BANK) {
            const isIntermediary = await this.isIntermediary(linkedBank);
            if (!isIntermediary) {
                throw new BlockchainError('Eurosystem reference-profile violation: all end-user wallets must be linked to a supervised intermediary (PSP or Bank).');
            }
        }
        return this.executeTransaction(this._walletRegistry, 'registerWallet', [wallet, walletType, linkedBank, kycHash], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'REGISTER_WALLET'
        });
    }
    async deactivateWallet(wallet: string, reason: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._walletRegistry, 'deactivateWallet', [wallet, reason], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'DEACTIVATE_WALLET'
        });
    }
    async reactivateWallet(wallet: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._walletRegistry, 'reactivateWallet', [wallet], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'REACTIVATE_WALLET'
        });
    }
    async updateLinkedBank(wallet: string, newBank: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._walletRegistry, 'updateLinkedBankAccount', [wallet, newBank], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'UPDATE_LINKED_BANK'
        });
    }
    async getWalletInfo(wallet: string) {
        try {
            const info = await this._callWalletRegistryGetWalletInfo(wallet);
            if (!info || typeof info.isActive !== 'boolean' || !info.linkedBankAccount || !info.kycHash) {
                throw new Error('Invalid wallet info returned from contract');
            }
            return {
                walletType: this._toNumber(info.walletType),
                walletTypeName: WalletType[this._toNumber(info.walletType)] || 'UNKNOWN',
                isActive: info.isActive,
                linkedBank: info.linkedBankAccount,
                customLimit: info.customLimit.toString(),
                kycHash: info.kycHash,
                registeredAt: new Date(this._toNumber(info.registrationTime) * 1000).toISOString(),
            };
        }
        catch (error) {
            throw new BlockchainError('Failed to get wallet info', error);
        }
    }
    async isRegistered(wallet: string): Promise<boolean> {
        try {
            return await this._callWalletRegistryIsRegistered(wallet);
        }
        catch (error) {
            throw new BlockchainError('Failed to check registration', error);
        }
    }
    async getHoldingLimit(wallet: string): Promise<string> {
        try {
            const func = this._holdingLimit.getFunction('holdingLimits');
            if (!func)
                throw new BlockchainError('Contract method holdingLimits not available');
            const limit = await func(wallet);
            return (limit as EBig).toString();
        }
        catch (error) {
            throw new BlockchainError('Failed to get holding limit', error);
        }
    }
    async isIntermediary(wallet: string): Promise<boolean> {
        try {
            const info = await this._callWalletRegistryGetWalletInfo(wallet);
            const type = this._toNumber(info.walletType);
            return type === WalletType.PSP || type === WalletType.BANK;
        }
        catch {
            return false;
        }
    }
    async mint(to: string, amount: bigint, justification: string, idempotencyKey: string, correlationId?: string, userId?: string) {
        await this.validateHoldingLimit(to, amount);
        await logAuditEvent({
            action: 'TOKENS_MINT_REQUESTED',
            actor: userId || 'system',
            resource: 'token',
            resourceId: to,
            details: { justification, amount: amount.toString(), idempotencyKey },
            result: 'success',
        });
        const clientKey = this._toBytes32Key(idempotencyKey);
        const result = await this.executeTransaction(this._mintBurn, 'mint', [to, amount, this._toBytes32Key(justification), clientKey], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'MINT_TOKENS'
        });
        await logAuditEvent({
            action: 'TOKENS_MINTED',
            actor: userId || 'system',
            resource: 'token',
            resourceId: to,
            details: {
                justification,
                amount: amount.toString(),
                idempotencyKey,
                txHash: result.txHash,
                blockNumber: result.blockNumber,
            },
            result: 'success',
        });
        return result;
    }
    async burn(from: string, amount: bigint, idempotencyKey: string, correlationId?: string, userId?: string) {
        const clientKey = this._toBytes32Key(idempotencyKey);
        return this.executeTransaction(this._mintBurn, 'burn', [from, amount, this._toBytes32Key(`burn:${from}`), clientKey], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'BURN_TOKENS'
        });
    }
    async transfer(from: string, to: string, amount: bigint, correlationId?: string, userId?: string) {
        await this.validateHoldingLimit(to, amount);
        const token = this._tokenLedger;
        return this.executeTransaction(token, 'transferFrom', [from, to, amount], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'TRANSFER_TOKENS'
        });
    }
    async allowanceForOperator(owner: string): Promise<bigint> {
        const token = this._tokenLedger;
        const func = token.getFunction('allowance');
        if (!func)
            throw new BlockchainError('Contract method allowance not available');
        const result = await func(owner, this.operatorAddress);
        return BigInt(result.toString());
    }
    async freezeAccount(account: string, reason: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._sanctions, 'freezeAccount', [account, this._toBytes32Key(reason)], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'FREEZE_ACCOUNT'
        });
    }
    async unfreezeAccount(account: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._sanctions, 'unfreezeAccount', [account], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'UNFREEZE_ACCOUNT'
        });
    }
    async escrowFunds(account: string, amount: bigint, legalBasis: string, expiry: bigint, correlationId?: string, userId?: string, options?: {
        beneficiary?: string;
        documentHash?: string;
        idempotencyKey?: string;
    }): Promise<{
        txHash: string;
        blockNumber: number;
        receipt: ethers.TransactionReceipt;
        escrowId: string;
    }> {
        const beneficiary = options?.beneficiary;
        if (!beneficiary || !options?.idempotencyKey)
            throw new ValidationError('Escrow requires beneficiary and idempotencyKey', {});
        const idempotencyKey = options!.idempotencyKey!;
        const documentHash = options?.documentHash
            ? this._toBytes32Key(options.documentHash)
            : ethers.ZeroHash;
        const { txHash, blockNumber, receipt } = await this.executeTransaction(this._escrow, 'createEscrow', [
            account,
            beneficiary,
            amount,
            expiry,
            this._toBytes32Key(legalBasis),
            documentHash,
            this._toBytes32Key(idempotencyKey),
        ], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'ESCROW_FUNDS'
        });
        const event = receipt.logs
            .map(log => {
            try {
                return this._escrow.interface.parseLog(log);
            }
            catch {
                return null;
            }
        })
            .find(parsed => parsed && parsed.name === 'EscrowCreated');
        if (!event) {
            throw new BlockchainError('EscrowCreated event not found in transaction receipt');
        }
        return {
            txHash,
            blockNumber,
            receipt,
            escrowId: event.args.escrowId as string,
        };
    }
    async releaseEscrowedFunds(account: string, to: string, correlationId?: string, userId?: string, options?: {
        escrowId?: string;
        idempotencyKey?: string;
    }) {
        if (!options?.escrowId || !options.idempotencyKey)
            throw new ValidationError('Escrow release requires escrowId and idempotencyKey', {});
        const escrow = await this.getEscrow(options.escrowId);
        if (escrow.source.toLowerCase() !== account.toLowerCase() || escrow.beneficiary.toLowerCase() !== to.toLowerCase()) {
            throw new ValidationError('Escrow source or beneficiary does not match the request', {});
        }
        const clientKey = this._toBytes32Key(options.idempotencyKey);
        return this.executeTransaction(this._escrow, 'releaseEscrow', [options.escrowId, clientKey], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'RELEASE_ESCROWED_FUNDS'
        });
    }
    async burnEscrowedFunds(account: string, correlationId?: string, userId?: string, options?: {
        escrowId?: string;
        idempotencyKey?: string;
    }) {
        if (!options?.escrowId || !options.idempotencyKey)
            throw new ValidationError('Escrow burn requires escrowId and idempotencyKey', {});
        if ((await this.getEscrow(options.escrowId)).source.toLowerCase() !== account.toLowerCase()) {
            throw new ValidationError('Escrow source does not match the request', {});
        }
        const clientKey = this._toBytes32Key(options.idempotencyKey);
        return this.executeTransaction(this._escrow, 'burnEscrow', [options.escrowId, clientKey], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'BURN_ESCROWED_FUNDS'
        });
    }
    async isAccountFrozen(account: string): Promise<boolean> {
        const contract = this._sanctions;
        const func = contract.getFunction('frozenAccounts');
        if (!func)
            throw new BlockchainError('Contract method frozenAccounts not available');
        return await func(account) as boolean;
    }
    async getEscrow(escrowId: string) {
        const func = this._escrow.getFunction('getEscrow');
        if (!func)
            throw new BlockchainError('Contract method getEscrow not available');
        const result = await func(escrowId);
        if (Number(result.state) === 0) throw new NotFoundError('Escrow case not found');
        return {
            source: result.source as string,
            beneficiary: result.beneficiary as string,
            amount: BigInt(result.amount.toString()),
            expiry: BigInt(result.expiry.toString()),
            caseReferenceHash: result.caseReferenceHash as string,
            documentHash: result.documentHash as string,
            state: Number(result.state),
        };
    }
    async getEscrowTotal(account: string): Promise<bigint> {
        const func = this._escrow.getFunction('activeEscrowBySource');
        if (!func)
            throw new BlockchainError('Contract method activeEscrowBySource not available');
        return BigInt((await func(account)).toString());
    }
    async isCentralBank(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isCentralBank');
        if (!func)
            throw new BlockchainError('Contract method isCentralBank not available');
        return await func(account) as boolean;
    }
    async isStateBank(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isStateBank');
        if (!func)
            throw new BlockchainError('Contract method isStateBank not available');
        return await func(account) as boolean;
    }
    async isLocalBank(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isLocalBank');
        if (!func)
            throw new BlockchainError('Contract method isLocalBank not available');
        return await func(account) as boolean;
    }
    async isPSP(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isPSP');
        if (!func)
            throw new BlockchainError('Contract method isPSP not available');
        return await func(account) as boolean;
    }
    async isMerchant(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isMerchant');
        if (!func)
            throw new BlockchainError('Contract method isMerchant not available');
        return await func(account) as boolean;
    }
    async isWalletHolder(account: string): Promise<boolean> {
        const func = this._permissioning.getFunction('isWalletHolder');
        if (!func)
            throw new BlockchainError('Contract method isWalletHolder not available');
        return await func(account) as boolean;
    }
    private async validateHoldingLimit(address: string, additionalAmount: bigint): Promise<void> {
        try {
            const exemptFn = this._holdingLimit.getFunction('exemptAccounts');
            const capacityFn = this._holdingLimit.getFunction('availableCapacity');
            const limitFn = this._holdingLimit.getFunction('holdingLimits');
            if (!exemptFn || !capacityFn || !limitFn) {
                throw new BlockchainError('Holding limit policy methods not available');
            }
            if (await exemptFn(address))
                return;
            const limit = BigInt((await limitFn(address)).toString());
            if (limit === 0n)
                return;
            const capacity = BigInt((await capacityFn(address)).toString());
            if (additionalAmount > capacity) {
                throw new BlockchainError(`Eurosystem reference-profile violation: recipient holding limit exceeded. Limit: ${limit}, Requested: ${additionalAmount}, Capacity: ${capacity}`);
            }
            return;
        }
        catch (error) {
            if (error instanceof BlockchainError)
                throw error;
            const msg = `Failed to verify holding limit for ${address}. Transaction blocked to preserve system integrity.`;
            logger.error('BLOCKCHAIN_SERVICE', 'HOLDING_LIMIT_CHECK_FAILED', { address, error: String(error) });
            throw new BlockchainError(msg, error);
        }
    }
    async balanceOf(address: string): Promise<string> {
        try {
            const balance = await this._callTokenBalanceOf(address);
            return balance.toString();
        }
        catch (error) {
            throw new BlockchainError('Failed to get balance', error);
        }
    }
    async totalSupply(): Promise<string> {
        try {
            const supply = await this._callTokenTotalSupply();
            return supply.toString();
        }
        catch (error) {
            throw new BlockchainError('Failed to get total supply', error);
        }
    }
    async executeWaterfall(wallet: string, correlationId?: string, userId?: string, idempotencyKey?: string) {
        return this.executeTransaction(this._waterfall, 'executeOverflowSweep', [wallet, this._toBytes32Key(idempotencyKey ?? crypto.randomUUID())], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'EXECUTE_WATERFALL'
        });
    }
    async executeReverseWaterfall(wallet: string, amount: bigint, idempotencyKey: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._waterfall, 'executeReverseWaterfall', [wallet, amount, this._toBytes32Key(idempotencyKey)], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'EXECUTE_REVERSE_WATERFALL'
        });
    }
    async isPaused(): Promise<boolean> {
        try {
            return await this._callTokenPaused();
        }
        catch (error) {
            throw new BlockchainError('Failed to check pause status', error);
        }
    }
    async pause(correlationId?: string, userId?: string) {
        if (!this.emergencySigner) {
            throw new BlockchainError('Modular pause requires BLOCKCHAIN_EMERGENCY_PRIVATE_KEY (emergency authority signer)');
        }
        return this.executeTransaction(this._emergency, 'pauseTransfers', [], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'PAUSE_CONTRACT',
            signer: this.emergencySigner,
        });
    }
    async proposeUnpause(correlationId?: string, userId?: string) {
        return this.executeTransaction(this._emergency, 'proposeUnpause', [], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'PROPOSE_UNPAUSE',
        });
    }
    async confirmUnpause(correlationId?: string, userId?: string) {
        if (!this.emergencySigner) {
            throw new BlockchainError('Modular confirmUnpause requires BLOCKCHAIN_EMERGENCY_PRIVATE_KEY as the second confirmer');
        }
        return this.executeTransaction(this._emergency, 'confirmUnpause', [], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'CONFIRM_UNPAUSE',
            signer: this.emergencySigner,
        });
    }
    async createConditionalPayment(payee: string, amount: bigint, conditionType: ConditionType, conditionData: string, expiresAt: number, arbiter: string, idempotencyKey: string, correlationId?: string, userId?: string): Promise<{
        txHash: string;
        blockNumber: number;
        paymentId: string;
    }> {
        const { txHash, blockNumber, receipt } = await this.executeTransaction(this._conditionalPayments, 'createConditionalPayment', [payee, amount, conditionType, conditionData, expiresAt, arbiter, this._toBytes32Key(idempotencyKey)], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'CREATE_CONDITIONAL_PAYMENT'
        });
        const event = receipt.logs
            .map(log => {
            try {
                return this._conditionalPayments.interface.parseLog(log);
            }
            catch {
                return null;
            }
        })
            .find(parsed => parsed && parsed.name === 'ConditionalPaymentCreated');
        if (!event) {
            throw new BlockchainError('ConditionalPaymentCreated event not found in transaction receipt');
        }
        const paymentId = event.args.paymentId as string;
        return {
            txHash,
            blockNumber,
            paymentId,
        };
    }
    async confirmDelivery(paymentId: string, proof: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'confirmDelivery', [paymentId, proof], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'CONFIRM_DELIVERY'
        });
    }
    async releasePayment(paymentId: string, proof: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'releasePayment', [paymentId, proof], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'RELEASE_PAYMENT'
        });
    }
    async refundPayment(paymentId: string, reason: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'refundPayment', [paymentId, reason], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'REFUND_PAYMENT'
        });
    }
    async claimExpiredPayment(paymentId: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'claimExpiredPayment', [paymentId], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'CLAIM_EXPIRED_PAYMENT'
        });
    }
    async disputePayment(paymentId: string, reason: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'disputePayment', [paymentId, reason], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'DISPUTE_PAYMENT'
        });
    }
    async resolveDispute(paymentId: string, releaseToPayee: boolean, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._conditionalPayments, 'resolveDispute', [paymentId, releaseToPayee], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'RESOLVE_DISPUTE'
        });
    }
    async getPayment(paymentId: string) {
        try {
            const payment = await this._callGetPayment(paymentId);
            return {
                payer: payment.payer,
                payee: payment.payee,
                amount: payment.amount.toString(),
                conditionType: this._toNumber(payment.conditionType),
                conditionTypeName: ConditionType[this._toNumber(payment.conditionType)] || 'UNKNOWN',
                conditionData: payment.conditionData,
                status: this._toNumber(payment.status),
                statusName: PaymentStatus[this._toNumber(payment.status)] || 'UNKNOWN',
                createdAt: new Date(Number(payment.createdAt) * 1000).toISOString(),
                expiresAt: new Date(Number(payment.expiresAt) * 1000).toISOString(),
                arbiter: payment.arbiter,
            };
        }
        catch (error) {
            throw new BlockchainError('Failed to get payment info', error);
        }
    }
    async hasRole(role: string, account: string): Promise<boolean> {
        try {
            return await this._callHasRole(role, account);
        }
        catch (error) {
            throw new BlockchainError('Failed to check role', error);
        }
    }
    async grantRole(role: string, account: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._permissioning, 'grantRole', [role, account], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'GRANT_ROLE'
        });
    }
    async revokeRole(role: string, account: string, correlationId?: string, userId?: string) {
        return this.executeTransaction(this._permissioning, 'revokeRole', [role, account], {
            ...(correlationId && { correlationId }),
            ...(userId && { userId }),
            operation: 'REVOKE_ROLE'
        });
    }
    getOperatorAddress(): string {
        return this.operatorAddress;
    }
    async getBlockNumber(): Promise<number> {
        return this.provider.getBlockNumber();
    }
    async getGasPrice(): Promise<string> {
        const feeData = await this.provider.getFeeData();
        return feeData.gasPrice?.toString() || '0';
    }
}
export const blockchainService = new BlockchainService();
