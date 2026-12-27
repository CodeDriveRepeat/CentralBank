import axios, { AxiosInstance } from 'axios';
import { v4 as uuidv4 } from 'uuid';
import type {
  ClientConfig,
  WalletConfig,
  TransferRequest,
  MintRequest,
  ConditionalPaymentRequest,
  WalletInfo,
  PaymentInfo,
  TransactionResult,
  EscrowRequest,
  EscrowCase,
} from './types';

/**
 * CBDT client for institutional reference integrations
 * 
 * @example
 * ```typescript
 * import { CentralBankClient } from '@centralbank/bank-sdk';
 * 
 * const client = new CentralBankClient({
 *   apiUrl: 'https://centralbank.local',
 *   apiKey: 'your-bank-api-key',
 * });
 * 
 * // Register a wallet
 * const wallet = await client.registerWallet({
 *   address: '0x...',
 *   type: WalletType.INDIVIDUAL,
 *   kycHash: '0x...',
 * });
 * 
 * // Transfer CBDT
 * const transfer = await client.transfer({
 *   from: '0x...',
 *   to: '0x...',
 *   amount: 10000, // minor units in the deployment profile
 *   signedTransaction: payerSignedTransaction,
 * });
 * ```
 */
export class CentralBankClient {
  private api: AxiosInstance;

  constructor(config: ClientConfig) {
    this.api = axios.create({
      baseURL: config.apiUrl,
      timeout: config.timeout || 30000,
      headers: {
        'X-API-Key': config.apiKey,
        'Content-Type': 'application/json',
      },
    });

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response.data,
      (error) => {
        const message = error.response?.data?.error?.message || error.message;
        const code = error.response?.data?.error?.code || 'UNKNOWN_ERROR';
        throw new Error(`[${code}] ${message}`);
      }
    );
  }

  // ============ Wallet Operations ============

  /**
   * Register a new wallet with KYC compliance
   */
  async registerWallet(params: {
    address: string;
    type: WalletConfig['type'];
    linkedBankAccount?: string;
    kycHash: string;
    idempotencyKey?: string;
  }): Promise<TransactionResult> {
    const response = await this.api.post('/wallets', {
      wallet: params.address,
      walletType: params.type,
      linkedBankAccount: params.linkedBankAccount,
      kycHash: params.kycHash,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Get wallet information including balance and limits
   */
  async getWallet(address: string): Promise<WalletInfo> {
    const response = await this.api.get(`/wallets/${address}`);
    return response.data;
  }

  /**
   * Get wallet balance in cents
   */
  async getBalance(address: string): Promise<{ balance: string; balanceFormatted: string }> {
    const response = await this.api.get(`/wallets/${address}/balance`);
    return response.data;
  }

  /**
   * Deactivate a wallet
   */
  async deactivateWallet(address: string, reason: string): Promise<TransactionResult> {
    const response = await this.api.post(`/wallets/${address}/deactivate`, {
      wallet: address,
      reason,
    });
    return response.data;
  }

  /**
   * Reactivate a wallet
   */
  async reactivateWallet(address: string): Promise<TransactionResult> {
    const response = await this.api.post(`/wallets/${address}/reactivate`);
    return response.data;
  }

  // ============ Transfer Operations ============

  /**
   * Transfer CBDT between wallets
   */
  async transfer(params: Omit<TransferRequest, 'idempotencyKey'> & { idempotencyKey?: string }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers', {
      ...params,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Mint new CBDT (NCB/ECB only)
   */
  async mint(params: Omit<MintRequest, 'idempotencyKey'> & { idempotencyKey?: string }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/mint', {
      ...params,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Burn CBDT (NCB/ECB only)
   */
  async burn(params: { from: string; amount: number; idempotencyKey?: string }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/burn', {
      ...params,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Execute waterfall - sweep excess to linked bank account
   */
  async executeWaterfall(walletAddress: string): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/waterfall', {
      wallet: walletAddress,
    });
    return response.data;
  }

  /**
   * Execute reverse waterfall - fund wallet from linked bank account
   */
  async executeReverseWaterfall(params: {
    wallet: string;
    amount: number;
    idempotencyKey?: string;
  }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/reverse-waterfall', {
      ...params,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Get total CBDT supply
   */
  async getTotalSupply(): Promise<{ totalSupply: string; totalSupplyFormatted: string }> {
    const response = await this.api.get('/transfers/total-supply');
    return response.data;
  }

  // ============ Conditional Payments ============

  /**
   * Create a conditional payment (escrow)
   */
  async createConditionalPayment(
    params: Omit<ConditionalPaymentRequest, 'idempotencyKey'> & { idempotencyKey?: string }
  ): Promise<TransactionResult & { paymentId: string }> {
    const response = await this.api.post('/payments', {
      ...params,
      idempotencyKey: params.idempotencyKey || uuidv4(),
    });
    return response.data;
  }

  /**
   * Get conditional payment details
   */
  async getPayment(paymentId: string): Promise<PaymentInfo> {
    const response = await this.api.get(`/payments/${paymentId}`);
    return response.data;
  }

  /**
   * Confirm delivery for a conditional payment
   */
  async confirmDelivery(paymentId: string, proof: string, payer: string, signedTransaction: string): Promise<TransactionResult> {
    const response = await this.api.post(`/payments/${paymentId}/confirm-delivery`, {
      paymentId,
      proof,
      payer,
      signedTransaction,
    });
    return response.data;
  }

  /**
   * Release funds from conditional payment
   */
  async releasePayment(paymentId: string, proof: string): Promise<TransactionResult> {
    const response = await this.api.post(`/payments/${paymentId}/release`, {
      paymentId,
      proof,
    });
    return response.data;
  }

  /**
   * Cancel a conditional payment
   */
  async cancelPayment(paymentId: string, reason: string, payer: string, signedTransaction: string): Promise<TransactionResult> {
    const response = await this.api.post(`/payments/${paymentId}/cancel`, { paymentId, reason, payer, signedTransaction });
    return response.data;
  }

  /**
   * Dispute a conditional payment
   */
  async disputePayment(paymentId: string, reason: string, actor: string, signedTransaction: string): Promise<TransactionResult> {
    const response = await this.api.post(`/payments/${paymentId}/dispute`, {
      paymentId,
      reason,
      actor,
      signedTransaction,
    });
    return response.data;
  }

  /** Resolve a dispute with an arbiter-authorized transaction. */
  async resolveDispute(paymentId: string, releaseToPayee: boolean, arbiter: string, signedTransaction: string): Promise<TransactionResult> {
    const response = await this.api.post(`/payments/${paymentId}/resolve`, {
      paymentId, releaseToPayee, arbiter, signedTransaction,
    });
    return response.data;
  }

  // ============ Modular escrow and emergency controls ============

  async placeEscrow(params: EscrowRequest): Promise<TransactionResult & { escrowId: string }> {
    const response = await this.api.post('/transfers/escrow', { ...params, idempotencyKey: params.idempotencyKey || uuidv4() });
    return response.data;
  }

  async getEscrowCase(escrowId: string): Promise<EscrowCase> {
    const response = await this.api.get(`/transfers/escrow/cases/${escrowId}`);
    return response.data;
  }

  async releaseEscrow(params: { account: string; to: string; escrowId: string; idempotencyKey?: string }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/release-escrow', { ...params, idempotencyKey: params.idempotencyKey || uuidv4() });
    return response.data;
  }

  async burnEscrow(params: { account: string; escrowId: string; idempotencyKey?: string }): Promise<TransactionResult> {
    const response = await this.api.post('/transfers/burn-escrow', { ...params, idempotencyKey: params.idempotencyKey || uuidv4() });
    return response.data;
  }

  async pauseLedger(): Promise<TransactionResult> {
    const response = await this.api.post('/admin/system/pause', {});
    return response.data;
  }

  /** Proposes recovery only; transfers and issuance remain paused until distinct-authority confirmation. */
  async proposeLedgerResume(): Promise<TransactionResult & { action: 'unpause_proposed' }> {
    const response = await this.api.post('/admin/system/propose-unpause', {});
    return response.data;
  }

  async confirmLedgerResume(): Promise<TransactionResult> {
    const response = await this.api.post('/admin/system/confirm-unpause', {});
    return response.data;
  }

  // ============ Utility Methods ============

  /**
   * Convert euros to cents (for API calls)
   */
  static eurosToCents(euros: number): number {
    return Math.round(euros * 100);
  }

  /**
   * Convert cents to euros (from API responses)
   */
  static centsToEuros(cents: number): number {
    return cents / 100;
  }

  /**
   * Format amount as EUR currency
   */
  static formatEuro(cents: number): string {
    return new Intl.NumberFormat('en-EU', {
      style: 'currency',
      currency: 'EUR',
    }).format(cents / 100);
  }

  /**
   * Generate idempotency key for requests
   */
  static generateIdempotencyKey(): string {
    return uuidv4();
  }
}
