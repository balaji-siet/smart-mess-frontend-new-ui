import { EventEmitter } from 'events';
import axios, { getApiUrl, isQaBuild, isQaProductionWritesEnabled } from './ApiService';
import { networkService, NetworkState } from './networkService';
import { initializeDatabase } from './localDatabase';
import {
  OfflineOperation,
  getSyncQueue,
  markOperationSyncing,
  markOperationSynced,
  markOperationFailed,
  incrementRetryCount,
  resetStaleSyncingOperations,
  countSyncQueueOperations,
} from './offlineOperationRepository';
import { saveReservationCache } from '../repositories/reservationCacheRepository';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SyncStatus = 'IDLE' | 'PENDING' | 'SYNCING' | 'SUCCESS' | 'ERROR';

export interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastSyncTime: string | null;
  lastError: string | null;
}

export enum ErrorClassification {
  TEMPORARY = 'TEMPORARY',
  PERMANENT = 'PERMANENT',
  RECONCILABLE = 'RECONCILABLE',
}

const RETRY_DELAYS = [2000, 5000, 10000];
const MAX_RETRIES = 3;

class OfflineSyncService extends EventEmitter {
  private syncInProgress: boolean = false;
  private state: SyncState = {
    status: 'IDLE',
    pendingCount: 0,
    lastSyncTime: null,
    lastError: null,
  };
  private isInitialized: boolean = false;

  constructor() {
    super();
  }

  /**
   * Initialize sync engine:
   * 1. Initialize local SQLite database
   * 2. Recover stale SYNCING operations
   * 3. Subscribe to network connectivity changes
   * 4. Check backend reachability and trigger sync if appropriate
   */
  public async init(): Promise<void> {
    if (this.isInitialized) return;
    this.isInitialized = true;

    try {
      await initializeDatabase();
      await this.resetStaleSyncingOperations();
      await this.updatePendingCount();

      // Listen for network reconnect
      networkService.on('change', async (netState: NetworkState) => {
        if (netState === NetworkState.ONLINE || netState === NetworkState.LOCAL_NETWORK) {
          const count = await countSyncQueueOperations(MAX_RETRIES);
          if (count > 0 && !this.syncInProgress) {
            console.log(`[OfflineSync] Network reconnected (${netState}), pending operations: ${count}. Starting sync.`);
            this.startSync().catch((err) => {
              console.error('[OfflineSync] Background sync failed on network change:', err?.message || err);
            });
          }
        }
      });

      // If backend is already reachable at startup, trigger background sync
      if (networkService.isBackendReachable()) {
        const count = await countSyncQueueOperations(MAX_RETRIES);
        if (count > 0) {
          console.log(`[OfflineSync] Startup sync initiated. Pending count: ${count}`);
          this.startSync().catch(() => {});
        }
      }
    } catch (err: any) {
      console.error('[OfflineSync] Initialization error:', err?.message || err);
    }
  }

  public getState(): SyncState {
    return { ...this.state };
  }

  public isSyncRunning(): boolean {
    return this.syncInProgress;
  }

  private updateState(partial: Partial<SyncState>): void {
    this.state = { ...this.state, ...partial };
    this.emit('stateChange', this.state);
  }

  public async updatePendingCount(): Promise<number> {
    try {
      const count = await countSyncQueueOperations(MAX_RETRIES);
      this.updateState({
        pendingCount: count,
        status: count > 0 && this.state.status === 'IDLE' ? 'PENDING' : this.state.status,
      });
      return count;
    } catch (e) {
      return 0;
    }
  }

  /**
   * Reset stale operations that were left in SYNCING state (e.g. unexpected app close)
   */
  public async resetStaleSyncingOperations(thresholdMs: number = 5 * 60 * 1000): Promise<number> {
    try {
      const resetCount = await resetStaleSyncingOperations(thresholdMs);
      if (resetCount > 0) {
        console.log(`[OfflineSync] Recovered ${resetCount} stale SYNCING operations back to PENDING`);
      }
      return resetCount;
    } catch (e: any) {
      console.warn('[OfflineSync] Failed to reset stale syncing operations:', e?.message || e);
      return 0;
    }
  }

  /**
   * Main synchronization entry point.
   * Protected by a single-sync lock (mutex).
   */
    public async startSync(): Promise<boolean> {
    if (this.syncInProgress) {
      console.log('[OfflineSync] Sync already in progress. Skipping duplicate request.');
      return false;
    }

    // QA Safety Guard: In QA build, block automatic replay of staging/offline mutations into live production database
    if (isQaBuild() && !isQaProductionWritesEnabled()) {
      console.log('[OfflineSync] QA Safety Mode: Automatic replay of offline operations to live production database is disabled.');
      this.updateState({
        status: 'IDLE',
        lastError: 'QA Read-Only Safeguard: Offline queue replay into live production database is disabled.',
      });
      return false;
    }

    // Reachability check
    const netState = networkService.getState();
    const reachable = networkService.isBackendReachable() || netState === NetworkState.ONLINE || netState === NetworkState.LOCAL_NETWORK;
    if (!reachable || netState === NetworkState.OFFLINE || netState === NetworkState.SERVER_UNAVAILABLE) {
      console.log(`[OfflineSync] Backend unreachable (state=${netState}). Sync blocked.`);
      return false;
    }

    this.syncInProgress = true;
    this.updateState({ status: 'SYNCING', lastError: null });
    console.log('[OfflineSync] Starting sync');

    let allSuccessful = true;

    try {
      const operations = await getSyncQueue(MAX_RETRIES);
      this.updateState({ pendingCount: operations.length });
      console.log(`[OfflineSync] Pending: ${operations.length}`);

      if (operations.length === 0) {
        this.updateState({ status: 'IDLE', lastSyncTime: new Date().toISOString() });
        console.log('[OfflineSync] Complete (nothing pending)');
        return true;
      }

      for (const op of operations) {
        const success = await this.processSingleOperation(op);
        if (!success) {
          allSuccessful = false;
        }
      }

      const remainingCount = await countSyncQueueOperations(MAX_RETRIES);
      this.updateState({
        status: allSuccessful ? 'SUCCESS' : (remainingCount > 0 ? 'ERROR' : 'SUCCESS'),
        pendingCount: remainingCount,
        lastSyncTime: new Date().toISOString(),
      });
      console.log(`[OfflineSync] Complete. Remaining pending: ${remainingCount}`);
      return allSuccessful;
    } catch (err: any) {
      console.error('[OfflineSync] Critical sync failure:', err?.message || err);
      this.updateState({
        status: 'ERROR',
        lastError: err?.message || 'Sync failed',
      });
      return false;
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Alias to startSync for processing pending operations
   */
  public async syncPendingOperations(): Promise<boolean> {
    return this.startSync();
  }

  /**
   * Alias to retry failed operations that are still retryable
   */
  public async retryFailedOperations(): Promise<boolean> {
    return this.startSync();
  }

  /**
   * Process a single queued operation according to its type and validation rules.
   */
  private async processSingleOperation(op: OfflineOperation): Promise<boolean> {
    const { operation_id, operation_type, user_role, retry_count = 0 } = op;

    // Rule: Student only writes for this phase
    if (user_role.toLowerCase() !== 'student') {
      const errMsg = `INVALID_ROLE: Role "${user_role}" not supported for offline writes in this phase.`;
      console.warn(`[OfflineSync] ${errMsg} Op: ${operation_id}`);
      await markOperationFailed(operation_id, errMsg);
      return false;
    }

    // Transition: PENDING / FAILED -> SYNCING
    await markOperationSyncing(operation_id);

    try {
      let payload: any = op.payload_json;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch (e) {
          // keep as is
        }
      }

      if (operation_type === 'RESERVE_MEAL') {
        return await this.syncReserveMeal(op, payload);
      } else if (operation_type === 'CANCEL_RESERVATION') {
        return await this.syncCancelReservation(op, payload);
      } else {
        const errMsg = `UNKNOWN_OPERATION_TYPE: ${operation_type}`;
        console.warn(`[OfflineSync] ${errMsg} Op: ${operation_id}`);
        await markOperationFailed(operation_id, errMsg);
        return false;
      }
    } catch (err: any) {
      return await this.handleOperationError(op, err);
    }
  }

  /**
   * Sync RESERVE_MEAL operation with backend.
   */
  private async syncReserveMeal(op: OfflineOperation, payload: any): Promise<boolean> {
    const apiUrl = getApiUrl();
    const targetDate = payload.date || payload.reservation_date || new Date().toISOString().split('T')[0];

    try {
      const response = await axios.post(`${apiUrl}/reservations`, {
        date: targetDate,
        breakfast: payload.breakfast !== undefined ? Boolean(payload.breakfast) : false,
        lunch: payload.lunch !== undefined ? Boolean(payload.lunch) : false,
        snacks: payload.snacks !== undefined ? Boolean(payload.snacks) : false,
        dinner: payload.dinner !== undefined ? Boolean(payload.dinner) : false,
        meal_type: payload.meal_type,
        roll_number: payload.roll_number || op.user_identifier,
      });

      if (response.status === 200 || response.status === 201) {
        await markOperationSynced(op.operation_id);
        console.log(`[OfflineSync] RESERVE_MEAL synced (${targetDate})`);

        // Cache update after successful sync
        try {
          const resData = response.data?.reservation || payload;
          await saveReservationCache({
            id: resData._id || op.operation_id,
            server_id: resData._id || undefined,
            roll_number: op.user_identifier || payload.roll_number || 'UNKNOWN',
            reservation_date: targetDate,
            meal_type: payload.meal_type || 'all',
            status: 'RESERVED',
            payload: resData,
          });
        } catch (cacheErr) {
          console.warn('[OfflineSync] Cache update failed (operation remains SYNCED):', cacheErr);
        }

        return true;
      }

      throw new Error(`Unexpected server response: ${response.status}`);
    } catch (err: any) {
      // Check for Reconcilable Conflict (e.g. already reserved)
      const errorMsg = err.response?.data?.error || err.message || '';
      if (this.isAlreadyReservedConflict(errorMsg)) {
        console.log(`[OfflineSync] Reconciling already-reserved state for op: ${op.operation_id}`);
        const reconciled = await this.verifyAndReconcileReservation(targetDate, payload, op.user_identifier);
        if (reconciled) {
          await markOperationSynced(op.operation_id);
          console.log(`[OfflineSync] RESERVE_MEAL reconciled & synced (${targetDate})`);
          return true;
        }
      }

      return await this.handleOperationError(op, err);
    }
  }

  /**
   * Sync CANCEL_RESERVATION operation with backend.
   */
  private async syncCancelReservation(op: OfflineOperation, payload: any): Promise<boolean> {
    const apiUrl = getApiUrl();
    const targetDate = payload.date || payload.reservation_date || new Date().toISOString().split('T')[0];

    try {
      const response = await axios.post(`${apiUrl}/cancel-reservation`, {
        date: targetDate,
        meal_type: payload.meal_type,
        roll_number: payload.roll_number || op.user_identifier,
      });

      if (response.status === 200 || response.status === 204) {
        await markOperationSynced(op.operation_id);
        console.log(`[OfflineSync] CANCEL_RESERVATION synced (${targetDate})`);

        // Cache update after cancellation
        try {
          await saveReservationCache({
            id: op.operation_id,
            roll_number: op.user_identifier || payload.roll_number || 'UNKNOWN',
            reservation_date: targetDate,
            meal_type: payload.meal_type || 'all',
            status: 'CANCELLED',
            payload: { cancelled: true, date: targetDate, meal_type: payload.meal_type },
          });
        } catch (cacheErr) {
          console.warn('[OfflineSync] Cache update failed (operation remains SYNCED):', cacheErr);
        }

        return true;
      }

      throw new Error(`Unexpected server response: ${response.status}`);
    } catch (err: any) {
      // Check for Reconcilable Conflict (e.g. already cancelled)
      const errorMsg = err.response?.data?.error || err.message || '';
      if (this.isAlreadyCancelledConflict(errorMsg)) {
        console.log(`[OfflineSync] Reconciling already-cancelled state for op: ${op.operation_id}`);
        await markOperationSynced(op.operation_id);
        console.log(`[OfflineSync] CANCEL_RESERVATION reconciled & synced (${targetDate})`);
        return true;
      }

      return await this.handleOperationError(op, err);
    }
  }

  /**
   * Classify error and apply retry or permanent failure logic.
   */
  private async handleOperationError(op: OfflineOperation, err: any): Promise<boolean> {
    const classification = this.classifyError(err);
    const status = err.response?.status;
    const errorDetail = err.response?.data?.error || err.userFriendlyMessage || err.message || 'Unknown error';
    const currentRetries = op.retry_count || 0;

    console.warn(`[OfflineSync] Error [${classification}] Op: ${op.operation_id} - ${errorDetail}`);

    if (classification === ErrorClassification.PERMANENT) {
      await markOperationFailed(op.operation_id, `PERMANENT: ${errorDetail}`);
      console.log(`[OfflineSync] ${op.operation_type} failed permanently: ${errorDetail}`);
      return false;
    }

    // Temporary failure: check retries
    const nextRetry = currentRetries + 1;
    await incrementRetryCount(op.operation_id);

    if (nextRetry < MAX_RETRIES) {
      const delayMs = RETRY_DELAYS[currentRetries] || 2000;
      await markOperationFailed(op.operation_id, `TEMPORARY (attempt ${nextRetry}/${MAX_RETRIES}): ${errorDetail}`);
      console.log(`[OfflineSync] ${op.operation_type} temporary failure, will retry in ${delayMs / 1000}s`);
    } else {
      await markOperationFailed(op.operation_id, `MAX_RETRIES_EXCEEDED: ${errorDetail}`);
      console.log(`[OfflineSync] ${op.operation_type} max retries exceeded. Retained for next sync.`);
    }

    return false;
  }

  /**
   * Classify whether an error is TEMPORARY, PERMANENT, or RECONCILABLE.
   */
  public classifyError(err: any): ErrorClassification {
    if (!err) return ErrorClassification.TEMPORARY;

    const status = err.response?.status;
    const msg = (err.response?.data?.error || err.message || '').toLowerCase();

    // Reconcilable
    if (this.isAlreadyReservedConflict(msg) || this.isAlreadyCancelledConflict(msg)) {
      return ErrorClassification.RECONCILABLE;
    }

    // Permanent
    if (
      status === 400 ||
      status === 401 ||
      status === 403 ||
      status === 404 ||
      status === 422 ||
      msg.includes('cutoff') ||
      msg.includes('expired') ||
      msg.includes('invalid meal') ||
      msg.includes('unauthorized') ||
      msg.includes('invalid role')
    ) {
      return ErrorClassification.PERMANENT;
    }

    // Temporary: Network failure, timeout, 500, 502, 503, 504
    if (
      !err.response ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      err.code === 'ECONNABORTED' ||
      err.code === 'ERR_NETWORK' ||
      msg.includes('timeout') ||
      msg.includes('network')
    ) {
      return ErrorClassification.TEMPORARY;
    }

    return ErrorClassification.TEMPORARY;
  }

  private isAlreadyReservedConflict(msg: string): boolean {
    const lower = msg.toLowerCase();
    return lower.includes('already reserved') || lower.includes('duplicate') || lower.includes('e11000');
  }

  private isAlreadyCancelledConflict(msg: string): boolean {
    const lower = msg.toLowerCase();
    return lower.includes('already cancelled') || lower.includes('not found') || lower.includes('no reservation');
  }

  /**
   * Helper to verify if the server reservation state matches the intended reservation.
   */
  private async verifyAndReconcileReservation(date: string, payload: any, rollNumber?: string): Promise<boolean> {
    try {
      const apiUrl = getApiUrl();
      const res = await axios.get(`${apiUrl}/reservations/today`, {
        params: { date, roll_number: rollNumber },
      });
      const serverReservations = res.data?.reservations;
      if (!serverReservations) return false;

      // Check if desired meal is true
      if (payload.breakfast && !serverReservations.breakfast) return false;
      if (payload.lunch && !serverReservations.lunch) return false;
      if (payload.snacks && !serverReservations.snacks) return false;
      if (payload.dinner && !serverReservations.dinner) return false;

      return true;
    } catch (e) {
      return false;
    }
  }
}

export const offlineSyncService = new OfflineSyncService();
