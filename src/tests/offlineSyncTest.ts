/**
 * SMART MESS OFFLINE SYNC ENGINE TEST HARNESS
 * 
 * Tests:
 * A. Queue reservation -> backend reachable -> SYNCED
 * B. Queue cancellation -> SYNCED
 * C. Backend unavailable -> operation remains pending
 * D. Reconnect -> pending item synchronizes
 * E. Two reconnect events -> one sync worker only
 * F. Duplicate reservation -> no duplicate server record (reconciliation)
 * G. Already cancelled -> reconciled correctly
 * H. Cutoff expired -> FAILED with reason
 * I. HTTP 500 -> retry_count increases
 * J. Stale SYNCING -> reset to PENDING
 * K. Multiple operations -> chronological processing
 * L. One permanent failure -> remaining independent operations continue
 */

import { initializeDatabase, executeSafeQuery, closeDatabase } from '../services/localDatabase';
import {
  addOperation,
  getOperationById,
  getSyncQueue,
  markOperationSyncing,
  OfflineOperation,
} from '../services/offlineOperationRepository';
import { offlineSyncService, ErrorClassification } from '../services/offlineSyncService';
import { networkService, NetworkState } from '../services/networkService';
import axios from '../services/ApiService';

export interface TestResult {
  test: string;
  passed: boolean;
  details?: string;
}

export const runOfflineSyncTests = async (): Promise<{ results: TestResult[]; summary: string }> => {
  const results: TestResult[] = [];
  console.log('=== STARTING SMART MESS OFFLINE SYNC ENGINE TESTS ===\n');

  try {
    // 0. Initialize Database and clean test state
    await initializeDatabase();
    await executeSafeQuery('DELETE FROM operations;');
    await executeSafeQuery('DELETE FROM cached_reservations;');

    // -------------------------------------------------------------
    // Test A: Queue reservation -> backend reachable -> SYNCED
    // -------------------------------------------------------------
    console.log('[Test A] Queue reservation -> backend reachable -> SYNCED');
    const opA_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: {
        date: '2026-09-01',
        breakfast: true,
        lunch: true,
        dinner: false,
        roll_number: 'TEST_STUDENT_01',
      },
    });

    // Mock network reachable
    (networkService as any).currentState = NetworkState.ONLINE;
    (networkService as any).backendReachable = true;

    // Spy/mock axios post for test A
    const originalPost = axios.post;
    const originalGet = axios.get;

    (axios as any).post = async (url: string, data: any) => {
      if (url.includes('/reservations') || url.includes('/reserve-meal')) {
        return {
          status: 200,
          data: {
            message: 'Reservations saved successfully',
            reservation: {
              _id: 'mock_res_01',
              student_id: 'mock_std_01',
              roll_number: data.roll_number || 'TEST_STUDENT_01',
              reservation_date: data.date,
              breakfast: data.breakfast,
              lunch: data.lunch,
              dinner: data.dinner,
            },
          },
        };
      }
      return { status: 200, data: {} };
    };

    await offlineSyncService.startSync();
    const opA = await getOperationById(opA_id);
    const passedA = opA?.status === 'SYNCED';
    results.push({
      test: 'A. Queue reservation -> backend reachable -> SYNCED',
      passed: passedA,
      details: `Status: ${opA?.status}`,
    });
    console.log(`Test A result: ${passedA ? 'PASS' : 'FAIL'} (status=${opA?.status})\n`);

    // -------------------------------------------------------------
    // Test B: Queue cancellation -> SYNCED
    // -------------------------------------------------------------
    console.log('[Test B] Queue cancellation -> SYNCED');
    const opB_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'CANCEL_RESERVATION',
      payload_json: {
        date: '2026-09-01',
        meal_type: 'breakfast',
        roll_number: 'TEST_STUDENT_01',
      },
    });

    (axios as any).post = async (url: string, data: any) => {
      if (url.includes('/cancel-reservation')) {
        return {
          status: 200,
          data: { message: 'Reservations cancelled successfully' },
        };
      }
      return { status: 200, data: {} };
    };

    await offlineSyncService.startSync();
    const opB = await getOperationById(opB_id);
    const passedB = opB?.status === 'SYNCED';
    results.push({
      test: 'B. Queue cancellation -> SYNCED',
      passed: passedB,
      details: `Status: ${opB?.status}`,
    });
    console.log(`Test B result: ${passedB ? 'PASS' : 'FAIL'} (status=${opB?.status})\n`);

    // -------------------------------------------------------------
    // Test C: Backend unavailable -> operation remains pending
    // -------------------------------------------------------------
    console.log('[Test C] Backend unavailable -> operation remains pending');
    const opC_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: {
        date: '2026-09-02',
        breakfast: true,
        roll_number: 'TEST_STUDENT_01',
      },
    });

    // Simulate OFFLINE
    (networkService as any).currentState = NetworkState.OFFLINE;
    (networkService as any).backendReachable = false;

    const syncAttemptC = await offlineSyncService.startSync();
    const opC = await getOperationById(opC_id);
    const passedC = syncAttemptC === false && opC?.status === 'PENDING';
    results.push({
      test: 'C. Backend unavailable -> operation remains pending',
      passed: passedC,
      details: `Sync executed: ${syncAttemptC}, Status: ${opC?.status}`,
    });
    console.log(`Test C result: ${passedC ? 'PASS' : 'FAIL'} (status=${opC?.status})\n`);

    // -------------------------------------------------------------
    // Test D: Reconnect -> pending item synchronizes
    // -------------------------------------------------------------
    console.log('[Test D] Reconnect -> pending item synchronizes');
    (networkService as any).currentState = NetworkState.ONLINE;
    (networkService as any).backendReachable = true;

    (axios as any).post = async (url: string, data: any) => {
      return {
        status: 200,
        data: { message: 'Reservations saved successfully', reservation: { _id: 'mock_res_c' } },
      };
    };

    await offlineSyncService.startSync();
    const opD = await getOperationById(opC_id);
    const passedD = opD?.status === 'SYNCED';
    results.push({
      test: 'D. Reconnect -> pending item synchronizes',
      passed: passedD,
      details: `Status: ${opD?.status}`,
    });
    console.log(`Test D result: ${passedD ? 'PASS' : 'FAIL'} (status=${opD?.status})\n`);

    // -------------------------------------------------------------
    // Test E: Two reconnect events -> one sync worker only
    // -------------------------------------------------------------
    console.log('[Test E] Two reconnect events -> one sync worker only (Single Sync Lock)');
    const opE_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-03', breakfast: true },
    });

    let syncCallCount = 0;
    (axios as any).post = async () => {
      syncCallCount++;
      // simulate network latency
      await new Promise((r) => setTimeout(r, 100));
      return { status: 200, data: { message: 'Saved' } };
    };

    // Trigger two simultaneous sync calls
    const [res1, res2] = await Promise.all([
      offlineSyncService.startSync(),
      offlineSyncService.startSync(),
    ]);

    // One must have returned true (or finished sync) and the other must have returned false (blocked by lock)
    const passedE = (res1 === true && res2 === false) || (res1 === false && res2 === true);
    results.push({
      test: 'E. Two reconnect events -> one sync worker only',
      passed: passedE,
      details: `res1=${res1}, res2=${res2}, syncCallCount=${syncCallCount}`,
    });
    console.log(`Test E result: ${passedE ? 'PASS' : 'FAIL'} (res1=${res1}, res2=${res2})\n`);

    // -------------------------------------------------------------
    // Test F: Duplicate reservation -> no duplicate server record (reconciled)
    // -------------------------------------------------------------
    console.log('[Test F] Duplicate reservation -> already reserved reconciled');
    const opF_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-04', lunch: true },
    });

    // Mock post returning 400 Already Reserved / Duplicate
    (axios as any).post = async () => {
      const err: any = new Error('E11000 duplicate key error');
      err.response = { status: 400, data: { error: 'already reserved for this date' } };
      throw err;
    };

    // Mock get returning server state with lunch: true
    (axios as any).get = async () => {
      return {
        status: 200,
        data: {
          reservations: { breakfast: false, lunch: true, dinner: false },
        },
      };
    };

    await offlineSyncService.startSync();
    const opF = await getOperationById(opF_id);
    const passedF = opF?.status === 'SYNCED';
    results.push({
      test: 'F. Duplicate reservation -> reconciled correctly as SYNCED',
      passed: passedF,
      details: `Status: ${opF?.status}`,
    });
    console.log(`Test F result: ${passedF ? 'PASS' : 'FAIL'} (status=${opF?.status})\n`);

    // -------------------------------------------------------------
    // Test G: Already cancelled -> reconciled correctly
    // -------------------------------------------------------------
    console.log('[Test G] Already cancelled -> reconciled correctly');
    const opG_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'CANCEL_RESERVATION',
      payload_json: { date: '2026-09-04', meal_type: 'dinner' },
    });

    (axios as any).post = async () => {
      const err: any = new Error('Already cancelled');
      err.response = { status: 400, data: { error: 'already cancelled or no reservation found' } };
      throw err;
    };

    await offlineSyncService.startSync();
    const opG = await getOperationById(opG_id);
    const passedG = opG?.status === 'SYNCED';
    results.push({
      test: 'G. Already cancelled -> reconciled correctly',
      passed: passedG,
      details: `Status: ${opG?.status}`,
    });
    console.log(`Test G result: ${passedG ? 'PASS' : 'FAIL'} (status=${opG?.status})\n`);

    // -------------------------------------------------------------
    // Test H: Cutoff expired -> FAILED with reason
    // -------------------------------------------------------------
    console.log('[Test H] Cutoff expired -> FAILED with reason');
    const opH_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-05', dinner: true },
    });

    (axios as any).post = async () => {
      const err: any = new Error('Cutoff expired');
      err.response = { status: 400, data: { error: 'Booking window closed: cutoff expired' } };
      throw err;
    };

    await offlineSyncService.startSync();
    const opH = await getOperationById(opH_id);
    const passedH = opH?.status === 'FAILED' && (opH?.last_error || '').includes('cutoff expired');
    results.push({
      test: 'H. Cutoff expired -> FAILED with reason',
      passed: passedH,
      details: `Status: ${opH?.status}, Error: ${opH?.last_error}`,
    });
    console.log(`Test H result: ${passedH ? 'PASS' : 'FAIL'} (status=${opH?.status})\n`);

    // -------------------------------------------------------------
    // Test I: HTTP 500 -> retry_count increases
    // -------------------------------------------------------------
    console.log('[Test I] HTTP 500 -> retry_count increases (Temporary failure)');
    const opI_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-06', breakfast: true },
    });

    (axios as any).post = async () => {
      const err: any = new Error('Internal Server Error');
      err.response = { status: 500, data: { error: 'Database timeout' } };
      throw err;
    };

    await offlineSyncService.startSync();
    const opI = await getOperationById(opI_id);
    const passedI = (opI?.retry_count || 0) >= 1 && opI?.status === 'FAILED';
    results.push({
      test: 'I. HTTP 500 -> retry_count increases',
      passed: passedI,
      details: `Retry count: ${opI?.retry_count}, Status: ${opI?.status}`,
    });
    console.log(`Test I result: ${passedI ? 'PASS' : 'FAIL'} (retries=${opI?.retry_count})\n`);

    // -------------------------------------------------------------
    // Test J: Stale SYNCING -> reset to PENDING
    // -------------------------------------------------------------
    console.log('[Test J] Stale SYNCING -> reset to PENDING');
    const opJ_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-07', lunch: true },
    });

    // Mark as SYNCING with an old attempt time (e.g. 10 minutes ago)
    await markOperationSyncing(opJ_id);
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    await executeSafeQuery(`UPDATE operations SET last_attempt_at = ? WHERE operation_id = ?;`, [tenMinsAgo, opJ_id]);

    const resetCount = await offlineSyncService.resetStaleSyncingOperations(5 * 60 * 1000);
    const opJ = await getOperationById(opJ_id);
    const passedJ = resetCount >= 1 && opJ?.status === 'PENDING';
    results.push({
      test: 'J. Stale SYNCING -> reset to PENDING',
      passed: passedJ,
      details: `Reset count: ${resetCount}, Status: ${opJ?.status}`,
    });
    console.log(`Test J result: ${passedJ ? 'PASS' : 'FAIL'} (status=${opJ?.status})\n`);

    // -------------------------------------------------------------
    // Test K: Multiple operations -> chronological processing
    // -------------------------------------------------------------
    console.log('[Test K] Multiple operations -> chronological processing');
    await executeSafeQuery('DELETE FROM operations;');

    const processedOrder: string[] = [];
    const opK1_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-10', breakfast: true, seq: 1 },
    });
    // small sleep so created_at differs
    await new Promise((r) => setTimeout(r, 50));

    const opK2_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'CANCEL_RESERVATION',
      payload_json: { date: '2026-09-10', meal_type: 'breakfast', seq: 2 },
    });
    await new Promise((r) => setTimeout(r, 50));

    const opK3_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-11', dinner: true, seq: 3 },
    });

    (axios as any).post = async (url: string, data: any) => {
      processedOrder.push(data.date || 'unknown');
      return { status: 200, data: { message: 'Success' } };
    };

    await offlineSyncService.startSync();
    const passedK =
      processedOrder.length === 3 &&
      processedOrder[0] === '2026-09-10' &&
      processedOrder[1] === '2026-09-10' &&
      processedOrder[2] === '2026-09-11';
    results.push({
      test: 'K. Multiple operations -> chronological processing',
      passed: passedK,
      details: `Processed order: ${JSON.stringify(processedOrder)}`,
    });
    console.log(`Test K result: ${passedK ? 'PASS' : 'FAIL'} (order=${JSON.stringify(processedOrder)})\n`);

    // -------------------------------------------------------------
    // Test L: One permanent failure -> remaining independent operations continue
    // -------------------------------------------------------------
    console.log('[Test L] One permanent failure -> remaining operations continue');
    await executeSafeQuery('DELETE FROM operations;');

    const opL1_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-20', dinner: true, failMe: true },
    });
    await new Promise((r) => setTimeout(r, 50));

    const opL2_id = await addOperation({
      user_identifier: 'TEST_STUDENT_01',
      user_role: 'student',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-09-21', dinner: true },
    });

    (axios as any).post = async (url: string, data: any) => {
      if (data.failMe || data.date === '2026-09-20') {
        const err: any = new Error('Cutoff expired');
        err.response = { status: 400, data: { error: 'cutoff expired' } };
        throw err;
      }
      return { status: 200, data: { message: 'Success' } };
    };

    await offlineSyncService.startSync();
    const opL1 = await getOperationById(opL1_id);
    const opL2 = await getOperationById(opL2_id);

    const passedL = opL1?.status === 'FAILED' && opL2?.status === 'SYNCED';
    results.push({
      test: 'L. One permanent failure -> remaining independent operations continue',
      passed: passedL,
      details: `opL1: ${opL1?.status}, opL2: ${opL2?.status}`,
    });
    console.log(`Test L result: ${passedL ? 'PASS' : 'FAIL'} (opL1=${opL1?.status}, opL2=${opL2?.status})\n`);

    // Restore original axios
    axios.post = originalPost;
    axios.get = originalGet;
  } catch (err: any) {
    console.error('OfflineSyncTests unexpected error:', err);
    results.push({
      test: 'Unexpected Test Harness Error',
      passed: false,
      details: err?.message || String(err),
    });
  }

  const allPassed = results.every((r) => r.passed);
  const summary = `Offline Sync Tests: ${results.filter((r) => r.passed).length}/${results.length} PASSED`;
  console.log(`=== SUMMARY: ${summary} ===`);

  return { results, summary };
};
