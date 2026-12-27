import fs from 'fs';
import readline from 'readline';
import path from 'path';
import { logAuditEvent, AuditAction } from '../utils/logger.js';

/**
 * Audit service for managing transaction and system audit logs
 */
export class AuditService {
  private async *readLogs() {
    const logPath = path.resolve('logs/audit.log');
    try {
      await fs.promises.access(logPath, fs.constants.R_OK);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }

    const fileStream = fs.createReadStream(logPath);
    const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
    let linesScanned = 0;
    try {
      for await (const line of rl) {
        // Fail explicitly rather than presenting a truncated audit as complete.
        if (++linesScanned > 100000) throw new Error('Audit scan limit reached');
        if (!line.trim()) continue;
        const entry = JSON.parse(line);
        if (!entry || typeof entry.timestamp !== 'string' || !Number.isFinite(Date.parse(entry.timestamp))) {
          throw new Error('Invalid audit log timestamp');
        }
        yield entry;
      }
    } finally {
      rl.close();
      fileStream.destroy();
    }
  }

  async queryLogs(filters: {
    startDate?: string;
    endDate?: string;
    userId?: string;
    action?: string;
    resource?: string;
    result?: 'success' | 'failure';
    correlationId?: string;
    limit: number;
    offset: number;
  }): Promise<{ logs: any[]; total: number }> {
    const logs: any[] = [];
    let total = 0;
    const startTime = filters.startDate ? Date.parse(filters.startDate) : -Infinity;
    const endTime = filters.endDate ? Date.parse(filters.endDate) : Infinity;

    for await (const entry of this.readLogs()) {
      const time = Date.parse(entry.timestamp);
      if (time < startTime || time > endTime) continue;
      if (filters.userId && entry.actor !== filters.userId) continue;
      if (filters.action && entry.action !== filters.action) continue;
      if (filters.resource && entry.resource !== filters.resource) continue;
      if (filters.result && entry.result !== filters.result) continue;
      if (filters.correlationId && entry.correlationId !== filters.correlationId && entry.resourceId !== filters.correlationId) continue;
      if (total >= filters.offset && logs.length < filters.limit) logs.push(entry);
      total++;
    }
    return { logs, total };
  }

  async getSummary() {
    const summary = {
      totalEvents: 0,
      eventsByType: {} as Record<string, number>,
      eventsByResult: { success: 0, failure: 0 },
      recentActivity: { lastHour: 0, lastDay: 0, lastWeek: 0 },
    };
    const counts = new Map<string, number>();
    const now = Date.now();
    for await (const entry of this.readLogs()) {
      summary.totalEvents++;
      if (typeof entry.action === 'string') {
        counts.set(entry.action, (counts.get(entry.action) ?? 0) + 1);
      }
      if (entry.result === 'success') summary.eventsByResult.success++;
      if (entry.result === 'failure') summary.eventsByResult.failure++;
      const age = now - Date.parse(entry.timestamp);
      if (age >= 0 && age <= 3600000) summary.recentActivity.lastHour++;
      if (age >= 0 && age <= 86400000) summary.recentActivity.lastDay++;
      if (age >= 0 && age <= 604800000) summary.recentActivity.lastWeek++;
    }
    summary.eventsByType = Object.fromEntries(counts);
    return summary;
  }

  /**
   * Log a transaction event with full context
   */
  async logTransactionEvent(
    correlationId: string,
    userId: string | undefined,
    transactionDetails: {
      type: string;
      amount?: string;
      from?: string;
      to?: string;
      asset?: string;
      txHash?: string;
      blockNumber?: number;
      contract?: string;
      method?: string;
      status: 'initiated' | 'pending' | 'completed' | 'failed';
      error?: string;
      metadata?: Record<string, any>;
    }
  ) {
    const actionMap: Record<string, AuditAction> = {
      initiated: 'TRANSACTION_INITIATED',
      pending: 'TRANSACTION_PENDING',
      completed: 'TRANSACTION_COMPLETED',
      failed: 'TRANSACTION_FAILED',
    };

    logAuditEvent({
      action: actionMap[transactionDetails.status] || 'TRANSACTION_INITIATED',
      actor: userId || 'system',
      resource: 'transaction',
      resourceId: correlationId,
      details: {
        transactionType: transactionDetails.type,
        amount: transactionDetails.amount,
        from: transactionDetails.from,
        to: transactionDetails.to,
        asset: transactionDetails.asset || 'CBDT',
        txHash: transactionDetails.txHash,
        blockNumber: transactionDetails.blockNumber,
        contract: transactionDetails.contract,
        method: transactionDetails.method,
        status: transactionDetails.status,
        error: transactionDetails.error,
        metadata: transactionDetails.metadata,
      },
      result: transactionDetails.status === 'failed' ? 'failure' : 'success',
      ...(transactionDetails.error && { errorMessage: transactionDetails.error }),
    });
  }

  /**
   * Log a compliance event
   */
  async logComplianceEvent(
    correlationId: string,
    userId: string | undefined,
    complianceDetails: {
      regulation?: string;
      requirement?: string;
      checkType: 'kyc' | 'aml' | 'sanctions' | 'holding_limit' | 'transaction_limit' | 'other';
      result: 'pass' | 'fail' | 'warning' | 'review_required';
      details?: Record<string, any>;
    }
  ) {
    const actionMap: Record<string, AuditAction> = {
      pass: 'COMPLIANCE_CHECK_PASSED',
      fail: 'COMPLIANCE_CHECK_FAILED',
      warning: 'COMPLIANCE_CHECK_WARNING',
      review_required: 'COMPLIANCE_CHECK_REVIEW_REQUIRED',
    };

    logAuditEvent({
      action: actionMap[complianceDetails.result] || 'COMPLIANCE_CHECK_PASSED',
      actor: userId || 'system',
      resource: 'compliance',
      resourceId: correlationId,
      details: {
        regulation: complianceDetails.regulation,
        requirement: complianceDetails.requirement,
        checkType: complianceDetails.checkType,
        result: complianceDetails.result,
        details: complianceDetails.details,
      },
      result: complianceDetails.result === 'fail' ? 'failure' : 'success',
    });
  }

  /**
   * Log a security event
   */
  async logSecurityEvent(
    correlationId: string,
    userId: string | undefined,
    securityDetails: {
      threatType: 'unauthorized_access' | 'suspicious_activity' | 'rate_limit_exceeded' | 'invalid_signature' | 'other';
      severity: 'low' | 'medium' | 'high' | 'critical';
      source: string;
      details?: Record<string, any>;
    }
  ) {
    logAuditEvent({
      action: 'SECURITY_THREAT_DETECTED',
      actor: userId || 'system',
      resource: 'security',
      resourceId: correlationId,
      details: {
        threatType: securityDetails.threatType,
        severity: securityDetails.severity,
        source: securityDetails.source,
        details: securityDetails.details,
      },
      result: securityDetails.severity === 'critical' ? 'failure' : 'success',
    });
  }

  /**
   * Log an operational event
   */
  async logOperationalEvent(
    correlationId: string,
    userId: string | undefined,
    operationalDetails: {
      component: string;
      operation: string;
      result: 'success' | 'failure' | 'degraded';
      duration?: number;
      details?: Record<string, any>;
    }
  ) {
    const actionMap: Record<string, AuditAction> = {
      success: 'OPERATIONAL_SUCCESS',
      failure: 'OPERATIONAL_FAILURE',
      degraded: 'OPERATIONAL_DEGRADED',
    };

    logAuditEvent({
      action: actionMap[operationalDetails.result] || 'OPERATIONAL_SUCCESS',
      actor: userId || 'system',
      resource: 'operational',
      resourceId: correlationId,
      details: {
        component: operationalDetails.component,
        operation: operationalDetails.operation,
        result: operationalDetails.result,
        duration: operationalDetails.duration,
        details: operationalDetails.details,
      },
      result: operationalDetails.result === 'failure' ? 'failure' : 'success',
    });
  }
}

// Export singleton instance
export const auditService = new AuditService();