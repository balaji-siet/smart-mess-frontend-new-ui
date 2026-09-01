// SQLite persistence test harness for SmartMess offline storage
// Run this file on an emulator/device (e.g., `expo start` and open the dev menu to run the script).
import { initializeDatabase, closeDatabase } from '../services/localDatabase';
import { saveMenuCache, getMenuCacheByDate } from '../repositories/menuCacheRepository';
import { saveMealSettingsCache, getMealSettingsCacheByDate } from '../repositories/mealSettingsCacheRepository';
import { saveReservationCache, getReservationCache } from '../repositories/reservationCacheRepository';
import { saveProfileCache, getProfileCache } from '../repositories/profileCacheRepository';
import {
  addOperation,
  getPendingOperations,
  markOperationSyncing,
  markOperationSynced,
  markOperationFailed,
  incrementRetryCount,
  countPendingOperations,
} from '../services/offlineOperationRepository';

const log = console.log;

const runTest = async () => {
  try {
    log('--- Initializing DB ---');
    await initializeDatabase();

    // 1. Insert sample cached menu
    const menu = {
      id: 'menu-001',
      menu_date: '2026-08-30',
      meal_type: 'lunch',
      payload: { items: ['Rice', 'Dal'] },
    };
    await saveMenuCache(menu);
    const fetchedMenu = await getMenuCacheByDate(menu.menu_date);
    log('Menu cache fetched:', fetchedMenu ? 'PASS' : 'FAIL');

    // 2. Queue a RESERVE_MEAL operation
    const reserveOpId = await addOperation({
      user_identifier: 'student-123',
      user_role: 'STUDENT',
      operation_type: 'RESERVE_MEAL',
      payload_json: { date: '2026-08-31', mealType: 'dinner' },
    });
    log('Queued RESERVE_MEAL operation_id:', reserveOpId);
    const pending1 = await getPendingOperations();
    log('Pending operations after reserve:', pending1.length === 1 ? 'PASS' : 'FAIL');

    // 3. Mark it SYNCING then SYNCED
    await markOperationSyncing(reserveOpId);
    await markOperationSynced(reserveOpId);
    const pendingAfterSync = await getPendingOperations();
    log('Pending after syncing (should be 0):', pendingAfterSync.length === 0 ? 'PASS' : 'FAIL');

    // 4. Queue a CANCEL_RESERVATION operation
    const cancelOpId = await addOperation({
      user_identifier: 'student-123',
      user_role: 'STUDENT',
      operation_type: 'CANCEL_RESERVATION',
      payload_json: { reservationId: 'abc123' },
    });
    log('Queued CANCEL_RESERVATION operation_id:', cancelOpId);
    const pending2 = await getPendingOperations();
    log('Pending after cancel queue:', pending2.length === 1 ? 'PASS' : 'FAIL');

    // 5. Simulate failure and retry
    await markOperationFailed(cancelOpId, 'Network error');
    await incrementRetryCount(cancelOpId);
    const pendingAfterFail = await getPendingOperations();
    log('Pending after failure (should be 0):', pendingAfterFail.length === 0 ? 'PASS' : 'FAIL');
    const count = await countPendingOperations();
    log('Count pending (should be 0):', count === 0 ? 'PASS' : 'FAIL');

    // 6. Close and reopen DB to verify persistence of SYNCED operation
    await closeDatabase();
    await initializeDatabase();
    const ops = await getPendingOperations();
    log('Pending after reopen (should be 0):', ops.length === 0 ? 'PASS' : 'FAIL');

    // 7. Verify cached menu persists after reopen
    const menuAfterReopen = await getMenuCacheByDate(menu.menu_date);
    log('Menu persists after reopen:', menuAfterReopen ? 'PASS' : 'FAIL');

    log('--- SQLite test harness completed ---');
  } catch (e) {
    log('TEST ERROR:', e);
  } finally {
    // Clean up
    await closeDatabase();
  }
};

runTest();
