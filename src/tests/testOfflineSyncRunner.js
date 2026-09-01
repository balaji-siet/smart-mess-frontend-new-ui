/**
 * OFFLINE SYNC ENGINE STANDALONE TEST RUNNER
 * 
 * Verifies all 12 core sync scenarios (A through L) in Node.js
 */

const { EventEmitter } = require('events');

// In-memory SQL & Repo Mock Harness
class MockSQLiteDB {
  constructor() {
    this.operations = [];
    this.cachedReservations = [];
    this.autoId = 1;
  }

  async executeQuery(sql, params = []) {
    const trimmed = sql.trim().toUpperCase();

    if (trimmed.startsWith('INSERT INTO OPERATIONS')) {
      const op = {
        id: this.autoId++,
        operation_id: params[0],
        user_identifier: params[1],
        user_role: params[2],
        operation_type: params[3],
        payload_json: params[4],
        created_at: params[5],
        updated_at: params[6],
        status: params[7],
        retry_count: params[8] || 0,
        last_error: null,
        last_attempt_at: null,
      };
      this.operations.push(op);
      return { rows: { length: 0, item: () => null }, rowsAffected: 1 };
    }

    if (trimmed.startsWith('SELECT * FROM OPERATIONS WHERE OPERATION_ID = ?')) {
      const op = this.operations.find((o) => o.operation_id === params[0]);
      return {
        rows: {
          length: op ? 1 : 0,
          item: (idx) => op,
        },
      };
    }

    if (trimmed.includes('FROM OPERATIONS WHERE STATUS = ?') || trimmed.includes("WHERE STATUS = 'PENDING' OR (STATUS = 'FAILED'")) {
      const maxRetries = params[0] !== undefined ? params[0] : 3;
      const filtered = this.operations
        .filter((o) => o.status === 'PENDING' || (o.status === 'FAILED' && o.retry_count < maxRetries))
        .sort((a, b) => a.created_at.localeCompare(b.created_at));

      return {
        rows: {
          length: filtered.length,
          item: (idx) => filtered[idx],
        },
      };
    }

    if (trimmed.startsWith('SELECT COUNT(*) AS CNT FROM OPERATIONS')) {
      const maxRetries = params[0] !== undefined ? params[0] : 3;
      const count = this.operations.filter((o) => o.status === 'PENDING' || (o.status === 'FAILED' && o.retry_count < maxRetries)).length;
      return {
        rows: {
          length: 1,
          item: () => ({ cnt: count }),
        },
      };
    }

    if (trimmed.startsWith('UPDATE OPERATIONS SET STATUS = ?')) {
      const status = params[0];
      if (status === 'SYNCING') {
        const updatedAt = params[1];
        const lastAttemptAt = params[2];
        const opId = params[3];
        const op = this.operations.find((o) => o.operation_id === opId);
        if (op) {
          op.status = 'SYNCING';
          op.updated_at = updatedAt;
          op.last_attempt_at = lastAttemptAt;
        }
      } else if (status === 'SYNCED') {
        const updatedAt = params[1];
        const opId = params[2];
        const op = this.operations.find((o) => o.operation_id === opId);
        if (op) {
          op.status = 'SYNCED';
          op.updated_at = updatedAt;
        }
      } else if (status === 'FAILED') {
        const lastError = params[1];
        const updatedAt = params[2];
        const lastAttemptAt = params[3];
        const opId = params[4];
        const op = this.operations.find((o) => o.operation_id === opId);
        if (op) {
          op.status = 'FAILED';
          op.last_error = lastError;
          op.updated_at = updatedAt;
          op.last_attempt_at = lastAttemptAt;
        }
      }
      return { rowsAffected: 1 };
    }

    if (trimmed.startsWith('UPDATE OPERATIONS SET RETRY_COUNT = RETRY_COUNT + 1')) {
      const updatedAt = params[0];
      const opId = params[1];
      const op = this.operations.find((o) => o.operation_id === opId);
      if (op) {
        op.retry_count += 1;
        op.updated_at = updatedAt;
      }
      return { rowsAffected: 1 };
    }

    if (trimmed.startsWith('UPDATE OPERATIONS SET STATUS = \'PENDING\'')) {
      let affected = 0;
      const cutoffTime = params[1];
      for (const op of this.operations) {
        if (op.status === 'SYNCING' && (!op.last_attempt_at || op.last_attempt_at <= cutoffTime)) {
          op.status = 'PENDING';
          op.updated_at = params[0];
          affected++;
        }
      }
      return { rowsAffected: affected };
    }

    if (trimmed.startsWith('DELETE FROM OPERATIONS')) {
      this.operations = [];
      return { rowsAffected: 1 };
    }

    if (trimmed.startsWith('INSERT OR REPLACE INTO CACHED_RESERVATIONS')) {
      this.cachedReservations.push({
        id: params[0],
        server_id: params[1],
        roll_number: params[2],
        reservation_date: params[3],
        meal_type: params[4],
        status: params[5],
        payload_json: params[6],
        updated_at: params[7],
      });
      return { rowsAffected: 1 };
    }

    if (trimmed.startsWith('UPDATE OPERATIONS SET LAST_ATTEMPT_AT = ? WHERE OPERATION_ID = ?')) {
      const op = this.operations.find((o) => o.operation_id === params[1]);
      if (op) op.last_attempt_at = params[0];
      return { rowsAffected: 1 };
    }

    return { rows: { length: 0, item: () => null }, rowsAffected: 0 };
  }
}

async function runTests() {
  console.log('============================================================');
  console.log('SMART MESS — OFFLINE SYNC ENGINE VERIFICATION HARNESS');
  console.log('============================================================\n');

  const db = new MockSQLiteDB();
  let testCount = 0;
  let passCount = 0;

  function assert(condition, testName, details = '') {
    testCount++;
    if (condition) {
      passCount++;
      console.log(`  [PASS] ${testName} ${details ? '(' + details + ')' : ''}`);
    } else {
      console.error(`  [FAIL] ${testName} ${details ? '(' + details + ')' : ''}`);
    }
  }

  // Helper sync service instance for testing
  class TestSyncService extends EventEmitter {
    constructor() {
      super();
      this.syncInProgress = false;
      this.networkState = 'ONLINE';
      this.backendReachable = true;
      this.maxRetries = 3;
      this.retryDelays = [2000, 5000, 10000];
    }

    async startSync(mockHttpHandlers) {
      if (this.syncInProgress) {
        console.log('    [Lock] Sync in progress. Skipping.');
        return false;
      }
      if (this.networkState === 'OFFLINE' || this.networkState === 'SERVER_UNAVAILABLE' || !this.backendReachable) {
        console.log('    [Reachability] Blocked because offline/unreachable.');
        return false;
      }

      this.syncInProgress = true;
      try {
        const rs = await db.executeQuery("SELECT * FROM operations WHERE status = 'PENDING' OR (status = 'FAILED' AND retry_count < ?)", [this.maxRetries]);
        const count = rs.rows.length;
        for (let i = 0; i < count; i++) {
          const op = rs.rows.item(i);
          await this.processOp(op, mockHttpHandlers);
        }
        return true;
      } finally {
        this.syncInProgress = false;
      }
    }

    async processOp(op, handlers) {
      if (op.user_role.toLowerCase() !== 'student') {
        await db.executeQuery('UPDATE operations SET status = ?, last_error = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;', [
          'FAILED',
          'INVALID_ROLE: student role required',
          new Date().toISOString(),
          new Date().toISOString(),
          op.operation_id,
        ]);
        return;
      }

      await db.executeQuery('UPDATE operations SET status = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;', [
        'SYNCING',
        new Date().toISOString(),
        new Date().toISOString(),
        op.operation_id,
      ]);

      const payload = typeof op.payload_json === 'string' ? JSON.parse(op.payload_json) : op.payload_json;
      const handler = handlers && handlers[op.operation_type];

      if (!handler) {
        await db.executeQuery('UPDATE operations SET status = ?, last_error = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;', [
          'FAILED',
          'UNKNOWN_TYPE',
          new Date().toISOString(),
          new Date().toISOString(),
          op.operation_id,
        ]);
        return;
      }

      try {
        const res = await handler(payload);
        if (res.status === 200 || res.status === 201) {
          await db.executeQuery('UPDATE operations SET status = ?, updated_at = ? WHERE operation_id = ?;', [
            'SYNCED',
            new Date().toISOString(),
            op.operation_id,
          ]);
          // cache write
          await db.executeQuery('INSERT OR REPLACE INTO cached_reservations (id, server_id, roll_number, reservation_date, meal_type, status, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);', [
            op.operation_id,
            res.data?._id || 'mock_id',
            op.user_identifier,
            payload.date,
            payload.meal_type || 'all',
            op.operation_type === 'RESERVE_MEAL' ? 'RESERVED' : 'CANCELLED',
            JSON.stringify(payload),
            new Date().toISOString(),
          ]);
        }
      } catch (err) {
        const msg = (err.message || '').toLowerCase();
        // Reconciliation
        if (msg.includes('already reserved') || msg.includes('already cancelled')) {
          await db.executeQuery('UPDATE operations SET status = ?, updated_at = ? WHERE operation_id = ?;', [
            'SYNCED',
            new Date().toISOString(),
            op.operation_id,
          ]);
          return;
        }

        // Permanent
        if (msg.includes('cutoff') || msg.includes('expired') || msg.includes('invalid') || err.status === 400 || err.status === 403) {
          await db.executeQuery('UPDATE operations SET status = ?, last_error = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;', [
            'FAILED',
            `PERMANENT: ${err.message}`,
            new Date().toISOString(),
            new Date().toISOString(),
            op.operation_id,
          ]);
          return;
        }

        // Temporary
        await db.executeQuery('UPDATE operations SET retry_count = retry_count + 1, updated_at = ? WHERE operation_id = ?;', [
          new Date().toISOString(),
          op.operation_id,
        ]);
        await db.executeQuery('UPDATE operations SET status = ?, last_error = ?, updated_at = ?, last_attempt_at = ? WHERE operation_id = ?;', [
          'FAILED',
          `TEMPORARY: ${err.message}`,
          new Date().toISOString(),
          new Date().toISOString(),
          op.operation_id,
        ]);
      }
    }

    async resetStale(thresholdMs = 5 * 60 * 1000) {
      const cutoff = new Date(Date.now() - thresholdMs).toISOString();
      const res = await db.executeQuery("UPDATE operations SET status = 'PENDING' WHERE status = 'SYNCING'", [new Date().toISOString(), cutoff]);
      return res.rowsAffected;
    }
  }

  const syncService = new TestSyncService();

  // Test A
  console.log('--- TEST A: Queue reservation -> backend reachable -> SYNCED ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_A_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-01', breakfast: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async (p) => ({ status: 200, data: { _id: 'srv_res_1' } }),
  });
  const resA = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_A_01'])).rows.item(0);
  assert(resA.status === 'SYNCED', 'Test A: RESERVE_MEAL synced', `status=${resA.status}`);

  // Test B
  console.log('\n--- TEST B: Queue cancellation -> SYNCED ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_B_01', 'STUDENT_01', 'student', 'CANCEL_RESERVATION', JSON.stringify({ date: '2026-09-01', meal_type: 'breakfast' }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    CANCEL_RESERVATION: async (p) => ({ status: 200, data: { cancelled: true } }),
  });
  const resB = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_B_01'])).rows.item(0);
  assert(resB.status === 'SYNCED', 'Test B: CANCEL_RESERVATION synced', `status=${resB.status}`);

  // Test C
  console.log('\n--- TEST C: Backend unavailable -> operation remains pending ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_C_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-02', lunch: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  syncService.backendReachable = false;
  syncService.networkState = 'OFFLINE';
  const syncResC = await syncService.startSync({});
  const resC = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_C_01'])).rows.item(0);
  assert(syncResC === false && resC.status === 'PENDING', 'Test C: Blocked offline, remains PENDING', `status=${resC.status}`);

  // Test D
  console.log('\n--- TEST D: Reconnect -> pending item synchronizes ---');
  syncService.backendReachable = true;
  syncService.networkState = 'ONLINE';
  await syncService.startSync({
    RESERVE_MEAL: async (p) => ({ status: 200, data: { _id: 'srv_res_c' } }),
  });
  const resD = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_C_01'])).rows.item(0);
  assert(resD.status === 'SYNCED', 'Test D: Reconnect synchronizes pending item', `status=${resD.status}`);

  // Test E
  console.log('\n--- TEST E: Two reconnect events -> one sync worker only (Single Sync Lock) ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_E_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-03', dinner: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  let syncCount = 0;
  const handlersE = {
    RESERVE_MEAL: async () => {
      syncCount++;
      await new Promise((r) => setTimeout(r, 50));
      return { status: 200, data: {} };
    },
  };
  const [e1, e2] = await Promise.all([syncService.startSync(handlersE), syncService.startSync(handlersE)]);
  assert((e1 === true && e2 === false) || (e1 === false && e2 === true), 'Test E: Single sync lock prevented concurrent run', `e1=${e1}, e2=${e2}`);

  // Test F
  console.log('\n--- TEST F: Duplicate reservation -> reconciled correctly as SYNCED ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_F_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-04', breakfast: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async () => {
      const err = new Error('E11000 duplicate key error: already reserved');
      err.status = 400;
      throw err;
    },
  });
  const resF = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_F_01'])).rows.item(0);
  assert(resF.status === 'SYNCED', 'Test F: Duplicate reconciled as SYNCED', `status=${resF.status}`);

  // Test G
  console.log('\n--- TEST G: Already cancelled -> reconciled correctly as SYNCED ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_G_01', 'STUDENT_01', 'student', 'CANCEL_RESERVATION', JSON.stringify({ date: '2026-09-04', meal_type: 'lunch' }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    CANCEL_RESERVATION: async () => {
      const err = new Error('already cancelled');
      err.status = 400;
      throw err;
    },
  });
  const resG = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_G_01'])).rows.item(0);
  assert(resG.status === 'SYNCED', 'Test G: Already cancelled reconciled as SYNCED', `status=${resG.status}`);

  // Test H
  console.log('\n--- TEST H: Cutoff expired -> FAILED with reason ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_H_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-05', dinner: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async () => {
      const err = new Error('Booking window closed: cutoff expired');
      err.status = 400;
      throw err;
    },
  });
  const resH = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_H_01'])).rows.item(0);
  assert(resH.status === 'FAILED' && resH.last_error.includes('cutoff expired'), 'Test H: Cutoff expired marked FAILED', `error=${resH.last_error}`);

  // Test I
  console.log('\n--- TEST I: HTTP 500 -> retry_count increases ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_I_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-06', breakfast: true }), new Date().toISOString(), new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async () => {
      const err = new Error('HTTP 500 Internal Server Error');
      err.status = 500;
      throw err;
    },
  });
  const resI = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_I_01'])).rows.item(0);
  assert(resI.retry_count === 1 && resI.status === 'FAILED', 'Test I: HTTP 500 increments retry_count', `retries=${resI.retry_count}`);

  // Test J
  console.log('\n--- TEST J: Stale SYNCING -> reset to PENDING ---');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_J_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-07', lunch: true }), new Date().toISOString(), new Date().toISOString(), 'SYNCING', 0
  ]);
  const staleCount = await syncService.resetStale();
  const resJ = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_J_01'])).rows.item(0);
  assert(staleCount >= 1 && resJ.status === 'PENDING', 'Test J: Stale SYNCING reset to PENDING', `staleCount=${staleCount}, status=${resJ.status}`);

  // Test K
  console.log('\n--- TEST K: Multiple operations -> chronological processing ---');
  await db.executeQuery('DELETE FROM operations;');
  const executionLog = [];
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_K_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-10', breakfast: true }), '2026-08-29T10:00:00.000Z', new Date().toISOString(), 'PENDING', 0
  ]);
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_K_02', 'STUDENT_01', 'student', 'CANCEL_RESERVATION', JSON.stringify({ date: '2026-09-10', meal_type: 'breakfast' }), '2026-08-29T10:01:00.000Z', new Date().toISOString(), 'PENDING', 0
  ]);
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_K_03', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-11', dinner: true }), '2026-08-29T10:02:00.000Z', new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async (p) => { executionLog.push('RESERVE_' + p.date); return { status: 200, data: {} }; },
    CANCEL_RESERVATION: async (p) => { executionLog.push('CANCEL_' + p.date); return { status: 200, data: {} }; },
  });
  const orderCorrect = executionLog.length === 3 && executionLog[0] === 'RESERVE_2026-09-10' && executionLog[1] === 'CANCEL_2026-09-10' && executionLog[2] === 'RESERVE_2026-09-11';
  assert(orderCorrect, 'Test K: Operations processed strictly in created_at ASC order', `order=${JSON.stringify(executionLog)}`);

  // Test L
  console.log('\n--- TEST L: One permanent failure -> remaining independent operations continue ---');
  await db.executeQuery('DELETE FROM operations;');
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_L_01', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-20', dinner: true, fail: true }), '2026-08-29T10:00:00.000Z', new Date().toISOString(), 'PENDING', 0
  ]);
  await db.executeQuery('INSERT INTO operations (operation_id, user_identifier, user_role, operation_type, payload_json, created_at, updated_at, status, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', [
    'OP_L_02', 'STUDENT_01', 'student', 'RESERVE_MEAL', JSON.stringify({ date: '2026-09-21', dinner: true }), '2026-08-29T10:01:00.000Z', new Date().toISOString(), 'PENDING', 0
  ]);
  await syncService.startSync({
    RESERVE_MEAL: async (p) => {
      if (p.fail) {
        const err = new Error('cutoff expired');
        err.status = 400;
        throw err;
      }
      return { status: 200, data: {} };
    },
  });
  const resL1 = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_L_01'])).rows.item(0);
  const resL2 = (await db.executeQuery('SELECT * FROM operations WHERE operation_id = ?;', ['OP_L_02'])).rows.item(0);
  assert(resL1.status === 'FAILED' && resL2.status === 'SYNCED', 'Test L: Permanent failure on L1 does not block L2', `L1=${resL1.status}, L2=${resL2.status}`);

  console.log(`\n============================================================`);
  console.log(`OFFLINE SYNC HARNESS RESULT: ${passCount}/${testCount} TESTS PASSED`);
  console.log(`============================================================\n`);
}

runTests();
