import { executeSafeQuery, getDatabase } from './localDatabase';
import { DatabaseError } from './DatabaseError';
import * as Crypto from 'expo-crypto';

/**
 * Generate a cryptographically‑secure UUID for operation identifiers.
 * Uses Crypto.randomUUID() when available; otherwise falls back to a SHA‑256
 * hash of random bytes.
 */
const generateOperationId = async (): Promise<string> => {
  // @ts-ignore – randomUUID may not be present in older versions
  if (typeof Crypto.randomUUID === 'function') {
    // Directly return the UUID string
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    return Crypto.randomUUID();
  }
  // Fallback: generate 16 random bytes and format as UUID v4 manually
  const randomBytes = await Crypto.getRandomBytesAsync(16);
  // Convert to hex and insert dashes according to RFC 4122 version 4 format
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  // Set version (4) and variant (10xx)
  const uuid = `${hex.substr(0, 8)}-${hex.substr(8, 4)}-4${hex.substr(13, 3)}-${
    ((parseInt(hex.substr(16, 2), 16) & 0x3) | 0x8).toString(16)
  }${hex.substr(18, 2)}-${hex.substr(20, 12)}`;
  return uuid;
};

export interface OfflineOperation {
  id?: number; // autoincrement primary key
  operation_id: string;
  user_identifier?: string;
  user_role: string;
  operation_type: string;
  payload_json: any;
  created_at: string;
  updated_at: string;
  status: string;
  retry_count?: number;
  last_error?: string | null;
  last_attempt_at?: string | null;
}


/** Add a new operation to the queue */
export const addOperation = async (op: Omit<OfflineOperation, 'operation_id' | 'created_at' | 'updated_at' | 'status'>): Promise<string> => {
  try {
    const operation_id = await generateOperationId();
    const now = new Date().toISOString();
    await executeSafeQuery(
      `INSERT INTO operations (
        operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        operation_id,
        op.user_identifier || null,
        op.user_role,
        op.operation_type,
        JSON.stringify(op.payload_json),
        now,
        now,
        'PENDING',
        0,
      ]
    );
    return operation_id;
  } catch (e) {
    throw new DatabaseError('Failed to add offline operation', e);
  }
};

/** Retrieve all pending operations */
export const getPendingOperations = async (): Promise<OfflineOperation[]> => {
  try {
    const rs = await executeSafeQuery(`SELECT * FROM operations WHERE status = ? ORDER BY created_at ASC;`, ['PENDING']);
    const ops: OfflineOperation[] = [];
    for (let i = 0; i < rs.rows.length; i++) {
      const row = rs.rows.item(i);
      ops.push({ ...row, payload_json: JSON.parse(row.payload_json) });
    }
    return ops;
  } catch (e) {
    throw new DatabaseError('Failed to fetch pending operations', e);
  }
};

/** Get operation by its unique operation_id */
export const getOperationById = async (operationId: string): Promise<OfflineOperation | null> => {
  try {
    const rs = await executeSafeQuery(`SELECT * FROM operations WHERE operation_id = ?;`, [operationId]);
    if (rs.rows.length === 0) return null;
    const row = rs.rows.item(0);
    return { ...row, payload_json: JSON.parse(row.payload_json) } as OfflineOperation;
  } catch (e) {
    throw new DatabaseError('Failed to get operation by id', e);
  }
};

/** Mark operation as SYNCING */
export const markOperationSyncing = async (operationId: string): Promise<void> => {
  try {
    const now = new Date().toISOString();
    await executeSafeQuery(
      `UPDATE operations SET status = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;`,
      ['SYNCING', now, now, operationId]
    );
  } catch (e) {
    throw new DatabaseError('Failed to mark operation SYNCING', e);
  }
};

/** Mark operation as SYNCED */
export const markOperationSynced = async (operationId: string): Promise<void> => {
  try {
    const now = new Date().toISOString();
    await executeSafeQuery(
      `UPDATE operations SET status = ?, updated_at = ? WHERE operation_id = ?;`,
      ['SYNCED', now, operationId]
    );
  } catch (e) {
    throw new DatabaseError('Failed to mark operation SYNCED', e);
  }
};

/** Mark operation as FAILED and store error message */
export const markOperationFailed = async (operationId: string, errorMsg: string): Promise<void> => {
  try {
    const now = new Date().toISOString();
    await executeSafeQuery(
      `UPDATE operations SET status = ?, last_error = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;`,
      ['FAILED', errorMsg, now, now, operationId]
    );
  } catch (e) {
    throw new DatabaseError('Failed to mark operation FAILED', e);
  }
};

/** Increment retry count */
export const incrementRetryCount = async (operationId: string): Promise<void> => {
  try {
    await executeSafeQuery(
      `UPDATE operations SET retry_count = retry_count + 1, updated_at = ? WHERE operation_id = ?;`,
      [new Date().toISOString(), operationId]
    );
  } catch (e) {
    throw new DatabaseError('Failed to increment retry count', e);
  }
};

/** Retrieve all operations ready for synchronization (PENDING or retryable FAILED) */
export const getSyncQueue = async (maxRetries: number = 3): Promise<OfflineOperation[]> => {
  try {
    const rs = await executeSafeQuery(
      `SELECT * FROM operations 
       WHERE status = 'PENDING' OR (status = 'FAILED' AND retry_count < ?) 
       ORDER BY created_at ASC;`,
      [maxRetries]
    );
    const ops: OfflineOperation[] = [];
    for (let i = 0; i < rs.rows.length; i++) {
      const row = rs.rows.item(i);
      let parsedPayload = row.payload_json;
      try {
        parsedPayload = JSON.parse(row.payload_json);
      } catch (e) {
        parsedPayload = row.payload_json;
      }
      ops.push({ ...row, payload_json: parsedPayload });
    }
    return ops;
  } catch (e) {
    throw new DatabaseError('Failed to fetch sync queue operations', e);
  }
};

/** Reset any stale SYNCING operations back to PENDING (e.g. if app crashed or timed out) */
export const resetStaleSyncingOperations = async (thresholdMs: number = 5 * 60 * 1000): Promise<number> => {
  try {
    const cutoffTime = new Date(Date.now() - thresholdMs).toISOString();
    const now = new Date().toISOString();
    const rs = await executeSafeQuery(
      `UPDATE operations 
       SET status = 'PENDING', updated_at = ? 
       WHERE status = 'SYNCING' AND (last_attempt_at IS NULL OR last_attempt_at <= ?);`,
      [now, cutoffTime]
    );
    return rs.rowsAffected || 0;
  } catch (e) {
    throw new DatabaseError('Failed to reset stale syncing operations', e);
  }
};

/** Count all operations requiring sync */
export const countSyncQueueOperations = async (maxRetries: number = 3): Promise<number> => {
  try {
    const rs = await executeSafeQuery(
      `SELECT COUNT(*) as cnt FROM operations 
       WHERE status = 'PENDING' OR (status = 'FAILED' AND retry_count < ?);`,
      [maxRetries]
    );
    return rs.rows.item(0).cnt as number;
  } catch (e) {
    throw new DatabaseError('Failed to count sync queue operations', e);
  }
};

/** Count pending operations */
export const countPendingOperations = async (): Promise<number> => {
  try {
    const rs = await executeSafeQuery(`SELECT COUNT(*) as cnt FROM operations WHERE status = ?;`, ['PENDING']);
    return rs.rows.item(0).cnt as number;
  } catch (e) {
    throw new DatabaseError('Failed to count pending operations', e);
  }
};

/** Delete an operation – optional; not used in this phase */
export const deleteOperation = async (operationId: string): Promise<void> => {
  try {
    await executeSafeQuery(`DELETE FROM operations WHERE operation_id = ?;`, [operationId]);
  } catch (e) {
    throw new DatabaseError('Failed to delete operation', e);
  }
};


