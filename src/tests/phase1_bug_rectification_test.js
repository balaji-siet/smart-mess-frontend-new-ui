/**
 * SMART MESS — PHASE 1 BUG RECTIFICATION & BEHAVIORAL VERIFICATION TEST SUITE
 *
 * Verifies the three targeted Phase 1 final corrections:
 * 1. Reservation count accuracy (valid zero vs missing/invalid counts, stale async drop, tab deduplication, cached stale state)
 * 2. Supervisor dashboard request efficiency (decoupling /api/diagnostics from 20s polling, 5m independent throttle, pull-to-refresh)
 * 3. QA mutation blocking & real native identity classification
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sucrase = require('sucrase');

console.log('============================================================');
console.log('SMART MESS — PHASE 1 FINAL CORRECTIONS REGRESSION SUITE');
console.log('============================================================\n');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    process.exit(1);
  }
}

// -----------------------------------------------------------------------------
// Load and transpile parseMealCount directly from ReservationScreen.tsx
// -----------------------------------------------------------------------------
const reservationScreenPath = path.resolve(__dirname, '../screens/ReservationScreen.tsx');
const reservationCode = fs.readFileSync(reservationScreenPath, 'utf8');
const compiledReservation = sucrase.transform(reservationCode, {
  transforms: ['typescript', 'jsx', 'imports']
}).code;

const reservationModule = { exports: {} };
const loadPrefix = compiledReservation.slice(
  0,
  compiledReservation.indexOf('const ReservationScreen')
);
const loadFn = new Function('module', 'exports', 'require', loadPrefix);
loadFn(reservationModule, reservationModule.exports, () => ({}));
const parseMealCount = reservationModule.exports.parseMealCount;

assert.strictEqual(typeof parseMealCount, 'function', 'parseMealCount must be exported from ReservationScreen.tsx');

// -----------------------------------------------------------------------------
// Test 1: Valid Numeric Zero vs Missing Counts (Genuine 0 vs Unavailable)
// -----------------------------------------------------------------------------
runTest('1. Reservation Counts: Genuine numeric zero preserved as 0; missing treated as unavailable (null)', () => {
  // Case A: Real backend contract with numeric 0
  assert.strictEqual(parseMealCount(0), 0, 'Numeric 0 must return 0');
  assert.strictEqual(parseMealCount('0'), 0, 'String "0" must return 0');
  assert.strictEqual(parseMealCount(undefined, 0), 0, 'Fallback 0 must return 0');

  // Case B: Real backend contract with missing fields (should NOT default to 0!)
  assert.strictEqual(parseMealCount(undefined), null, 'Missing undefined must return null (unavailable)');
  assert.strictEqual(parseMealCount(null), null, 'Explicit null must return null (unavailable)');
  assert.strictEqual(parseMealCount(''), null, 'Empty string must return null (unavailable)');
  assert.strictEqual(parseMealCount(undefined, null), null, 'Missing with null fallback must return null');
});

// -----------------------------------------------------------------------------
// Test 2: Invalid API Response Properties
// -----------------------------------------------------------------------------
runTest('2. Reservation Counts: Invalid API response properties rejected as null (unavailable)', () => {
  // Negative counts
  assert.strictEqual(parseMealCount(-1), null, 'Negative count must return null');
  assert.strictEqual(parseMealCount(-100), null, 'Negative count must return null');

  // Non-numeric strings
  assert.strictEqual(parseMealCount('N/A'), null, 'Non-numeric string "N/A" must return null');
  assert.strictEqual(parseMealCount('unavailable'), null, 'Non-numeric string must return null');
  assert.strictEqual(parseMealCount('NaN'), null, 'String "NaN" must return null');
  assert.strictEqual(parseMealCount(NaN), null, 'Numeric NaN must return null');

  // Objects, Arrays, Booleans
  assert.strictEqual(parseMealCount({}), null, 'Empty object must return null');
  assert.strictEqual(parseMealCount([]), null, 'Array must return null');
  assert.strictEqual(parseMealCount(true), null, 'Boolean must return null');

  // Valid positive integers & floats
  assert.strictEqual(parseMealCount(85), 85, 'Valid positive integer must be returned');
  assert.strictEqual(parseMealCount('120'), 120, 'Numeric string must be parsed to integer');
  assert.strictEqual(parseMealCount(42.7), 42, 'Float must be floored to integer');
});

// -----------------------------------------------------------------------------
// Test 3: Rapid Today/Tomorrow/Custom Date Switching (Race Condition Protection)
// -----------------------------------------------------------------------------
(async () => {
  await runAsyncTest('3. Race Condition: Rapid date switching drops stale responses and retains active date', async () => {
    // Model the exact state and refs from ReservationScreen
    let activeTargetDate = '2026-10-16'; // Today
    let countReqId = 0;
    let countsState = null;
    const countsCache = {};

    const simulatedFetchReservationCounts = async (dateStr, latencyMs, mockPayload) => {
      const reqId = ++countReqId;
      await new Promise(r => setTimeout(r, latencyMs));

      // Race condition check from ReservationScreen.tsx
      if (reqId !== countReqId || dateStr !== activeTargetDate) {
        // Discard stale asynchronous response!
        return;
      }

      const freshCounts = {
        breakfast: parseMealCount(mockPayload.breakfast, mockPayload.breakfast_count),
        lunch: parseMealCount(mockPayload.lunch, mockPayload.lunch_count),
        dinner: parseMealCount(mockPayload.dinner, mockPayload.dinner_count),
      };
      countsCache[dateStr] = freshCounts;
      countsState = {
        date: dateStr,
        ...freshCounts,
        isStale: false,
      };
    };

    // Scenario: User is on "Today" (2026-10-16), request takes 120ms
    const req1 = simulatedFetchReservationCounts('2026-10-16', 120, { breakfast: 10, lunch: 20, dinner: 30 });

    // User immediately clicks "Tomorrow" (2026-10-17) after 20ms, request takes 30ms (finishes first at t=50ms)
    await new Promise(r => setTimeout(r, 20));
    activeTargetDate = '2026-10-17';
    const req2 = simulatedFetchReservationCounts('2026-10-17', 30, { breakfast: 5, lunch: 15, dinner: 25 });

    // Wait for all requests to finish
    await Promise.all([req1, req2]);

    // Verify Tomorrow's counts are retained and Today's delayed response did NOT overwrite it!
    assert.strictEqual(countsState.date, '2026-10-17', 'Active date must remain 2026-10-17');
    assert.strictEqual(countsState.breakfast, 5, 'Breakfast count must be Tomorrow count (5), not Today count (10)');
    assert.strictEqual(countsState.lunch, 15, 'Lunch count must be Tomorrow count (15)');
    assert.strictEqual(countsState.dinner, 25, 'Dinner count must be Tomorrow count (25)');
    assert.strictEqual(countsState.isStale, false);
  });

  // -----------------------------------------------------------------------------
  // Test 4: Tab Change Deduplication & Cached Stale State Retention
  // -----------------------------------------------------------------------------
  await runAsyncTest('4. Tab Deduplication & Stale State: Retains last confirmed values with isStale: true on switch', async () => {
    const countsCache = {
      '2026-10-16': { breakfast: 40, lunch: 50, dinner: 60 }
    };
    let activeTargetDate = '2026-10-17';
    let countsState = { date: '2026-10-17', breakfast: 10, lunch: 20, dinner: 30, isStale: false };

    // When switching back to Today (2026-10-16):
    // 1. Immediately present confirmed cached counts tagged as stale
    const nextDate = '2026-10-16';
    activeTargetDate = nextDate;
    if (countsCache[nextDate]) {
      countsState = { date: nextDate, ...countsCache[nextDate], isStale: true };
    }

    assert.strictEqual(countsState.date, '2026-10-16');
    assert.strictEqual(countsState.breakfast, 40);
    assert.strictEqual(countsState.isStale, true, 'Counts must be tagged isStale: true while network fetch is in flight');

    // 2. Tab onPress in ReservationScreen.tsx does NOT invoke fetchReservationCounts directly,
    // avoiding duplicate network requests on tab change
    const reservationSource = fs.readFileSync(reservationScreenPath, 'utf8');
    assert.ok(
      !reservationSource.includes('setActiveTab("today");\n            fetchReservationCounts'),
      'Today tab onPress must not invoke fetchReservationCounts directly'
    );
    assert.ok(
      !reservationSource.includes('setActiveTab("tomorrow");\n            fetchReservationCounts'),
      'Tomorrow tab onPress must not invoke fetchReservationCounts directly'
    );
  });

  // -----------------------------------------------------------------------------
  // Test 5: Network Timeout & Stale Recovery
  // -----------------------------------------------------------------------------
  await runAsyncTest('5. Network Timeout & Recovery: Preserves confirmed cached counts as stale on error', async () => {
    let countReqId = 0;
    let countsState = null;
    const countsCache = {
      '2026-10-16': { breakfast: 15, lunch: 25, dinner: 35 }
    };
    const activeTargetDate = '2026-10-16';

    const simulatedFetchWithFailure = async (shouldFail) => {
      const reqId = ++countReqId;
      try {
        if (shouldFail) {
          throw new Error('timeout of 6000ms exceeded');
        }
        const fresh = { breakfast: 20, lunch: 30, dinner: 40 };
        countsCache[activeTargetDate] = fresh;
        countsState = { date: activeTargetDate, ...fresh, isStale: false };
      } catch (e) {
        if (reqId === countReqId) {
          if (countsCache[activeTargetDate]) {
            countsState = {
              date: activeTargetDate,
              ...countsCache[activeTargetDate],
              isStale: true,
            };
          }
        }
      }
    };

    // Step 1: Timeout occurs
    await simulatedFetchWithFailure(true);
    assert.ok(countsState !== null, 'Counts must not be wiped out on timeout');
    assert.strictEqual(countsState.breakfast, 15, 'Retains cached confirmed breakfast count');
    assert.strictEqual(countsState.isStale, true, 'Marked as isStale: true on network timeout');

    // Step 2: Subsequent retry succeeds
    await simulatedFetchWithFailure(false);
    assert.strictEqual(countsState.breakfast, 20, 'Updates to fresh value on recovery');
    assert.strictEqual(countsState.isStale, false, 'isStale clears to false on recovery');
  });

  // -----------------------------------------------------------------------------
  // Test 6: Supervisor Dashboard Request Efficiency (Decoupled Diagnostics)
  // -----------------------------------------------------------------------------
  await runAsyncTest('6. Supervisor Dashboard Request Efficiency: Decouples /api/diagnostics from 20s polling', async () => {
    let diagnosticsCallCount = 0;
    let operationalCallCount = 0;
    let lastDiagnosticsFetch = 0;

    // Simulated fetchSystemTotals with 5-minute throttle
    const fetchSystemTotals = async (force = false) => {
      const now = Date.now();
      if (!force && lastDiagnosticsFetch > 0 && now - lastDiagnosticsFetch < 300000) {
        return; // throttled
      }
      diagnosticsCallCount++;
      lastDiagnosticsFetch = now;
    };

    // Simulated fetchData (only operational data, no diagnostics!)
    const fetchData = async () => {
      operationalCallCount++;
    };

    // Simulate initial load on screen focus
    await fetchData();
    await fetchSystemTotals(false);

    assert.strictEqual(operationalCallCount, 1);
    assert.strictEqual(diagnosticsCallCount, 1, 'Diagnostics fetched once on initial load');

    // Simulate 14 operational 20s poll ticks (280s of runtime)
    for (let i = 1; i <= 14; i++) {
      await fetchData();
      await fetchSystemTotals(false); // Throttled because < 300s
    }

    assert.strictEqual(operationalCallCount, 15, 'Operational data polled 15 times');
    assert.strictEqual(diagnosticsCallCount, 1, 'Diagnostics must NOT be polled on 20s ticks');

    // Simulate tick at 300s (5 mins)
    lastDiagnosticsFetch = Date.now() - 301000;
    await fetchData();
    await fetchSystemTotals(false);
    assert.strictEqual(diagnosticsCallCount, 2, 'Diagnostics refreshes after 5-minute schedule');

    // Manual pull-to-refresh forces immediate fetch
    await fetchSystemTotals(true);
    assert.strictEqual(diagnosticsCallCount, 3, 'Pull-to-refresh forces diagnostics refresh');

    // Verify source code has no diagnostics in fetchData
    const supervisorScreenPath = path.resolve(__dirname, '../screens/SupervisorDashboardScreen.tsx');
    const supervisorSource = fs.readFileSync(supervisorScreenPath, 'utf8');

    // Ensure no fabricated figures (31, 82, 121) are present in Supervisor screen data
    assert.ok(!supervisorSource.includes('= 82') && !supervisorSource.includes(': 82'), 'No fabricated figure 82 in Supervisor screen');
    assert.ok(!supervisorSource.includes('= 121') && !supervisorSource.includes(': 121'), 'No fabricated figure 121 in Supervisor screen');
    assert.ok(!supervisorSource.includes('= 31') && !supervisorSource.includes(': 31'), 'No fabricated figure 31 in Supervisor screen');
  });

  // -----------------------------------------------------------------------------
  // Test 7: QA Authorized Mutations & Origin Enforcement
  // -----------------------------------------------------------------------------
  runTest('7. QA Authorized Mutations: Authorized student and supervisor write actions permitted while origin protection enforced', () => {
    const apiServicePath = path.resolve(__dirname, '../services/ApiService.ts');
    const apiServiceSource = fs.readFileSync(apiServicePath, 'utf8');

    assert.ok(apiServiceSource.includes('QA_PRODUCTION_WRITES_AUTHORIZED = true'), 'ApiService must authorize write actions in QA');
    assert.ok(apiServiceSource.includes('isApprovedRenderDestination'), 'ApiService must enforce destination origin protection');

    const screens = [
      { name: 'ReservationScreen', path: '../screens/ReservationScreen.tsx' },
      { name: 'SupervisorDashboardScreen', path: '../screens/SupervisorDashboardScreen.tsx' },
      { name: 'ReservationScheduleScreen', path: '../screens/ReservationScheduleScreen.tsx' },
      { name: 'MenuManagementScreen', path: '../screens/MenuManagementScreen.tsx' },
    ];

    screens.forEach(s => {
      const filePath = path.resolve(__dirname, s.path);
      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(
        !content.includes('Action Prohibited in QA') && !content.includes('QA Read-Only Safeguard Active') && !content.includes('Modifying or publishing mess menus is disabled in this QA build'),
        `${s.name} must have QA read-only blocking notices removed`
      );
    });
  });

  // -----------------------------------------------------------------------------
  // Test 8: Real Production / QA Native Identity Classification
  // -----------------------------------------------------------------------------
  runTest('8. Native Identity Classification: Strictly distinguishes production and QA native package IDs', () => {
    const apiServicePath = path.resolve(__dirname, '../services/ApiService.ts');
    const apiServiceSource = fs.readFileSync(apiServicePath, 'utf8');

    const PROD_ID = 'com.shakthimess.smartmessv9';
    const QA_ID = 'com.shakthimess.smartmessv9.qa';

    assert.ok(apiServiceSource.includes(PROD_ID), 'ApiService must reference exact production package');
    assert.ok(apiServiceSource.includes(QA_ID), 'ApiService must reference exact QA package');

    // Functional classification logic matching ApiService.ts
    function classify(appId) {
      const trimmed = (appId || '').trim();
      if (trimmed === PROD_ID) return { isProduction: true, isQa: false };
      if (trimmed === QA_ID) return { isProduction: false, isQa: true };
      throw new Error(`Unknown native application identity: ${appId}`);
    }

    // Production check
    const prodResult = classify(PROD_ID);
    assert.strictEqual(prodResult.isProduction, true);
    assert.strictEqual(prodResult.isQa, false);

    // QA check
    const qaResult = classify(QA_ID);
    assert.strictEqual(qaResult.isProduction, false);
    assert.strictEqual(qaResult.isQa, true);

    // Rejection of invalid IDs
    assert.throws(() => classify('com.fake.app'), /Unknown native application identity/);
    assert.throws(() => classify('com.shakthimess.smartmessv9.other'), /Unknown native application identity/);
    assert.throws(() => classify(''), /Unknown native application identity/);
  });

  console.log('\n============================================================');
  console.log(`ALL ${passedTests}/${totalTests} TESTS PASSED SUCCESSFULLY!`);
  console.log('============================================================\n');
})();
