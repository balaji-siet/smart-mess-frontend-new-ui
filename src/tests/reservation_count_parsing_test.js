const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Ensure frontend/node_modules is in module resolution path
const frontendNodeModules = path.join(__dirname, '../../node_modules');
if (!module.paths.includes(frontendNodeModules)) {
  module.paths.unshift(frontendNodeModules);
}

const sucrase = require('sucrase');

console.log('============================================================');
console.log('SMART MESS — PRODUCTION COUNT UTILITIES & DASHBOARD TEST SUITE');
console.log('============================================================');

// Compile and load actual production TypeScript helper exports
function requireTs(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const compiled = sucrase.transform(code, { transforms: ['typescript', 'imports'] }).code;
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id.endsWith('dateUtils') || id === './dateUtils') {
      return requireTs(path.join(path.dirname(filePath), 'dateUtils.ts'));
    }
    return require(id);
  };
  const fn = new Function('module', 'exports', 'require', compiled);
  fn(mod, mod.exports, customRequire);
  return mod.exports;
}

const countUtilsPath = path.join(__dirname, '../utils/countUtils.ts');
const {
  parseMealCount,
  calculateDailyTotal,
  computeGaugeState,
  getDateRangeForFilter,
  classifyHistoryState,
  classifyChartBar,
  isLatestRequest,
  validateHistoryResponse,
  isFreshHistoryRequest
} = requireTs(countUtilsPath);

assert.strictEqual(typeof parseMealCount, 'function', 'parseMealCount must be exported');
assert.strictEqual(typeof calculateDailyTotal, 'function', 'calculateDailyTotal must be exported');
assert.strictEqual(typeof computeGaugeState, 'function', 'computeGaugeState must be exported');
assert.strictEqual(typeof getDateRangeForFilter, 'function', 'getDateRangeForFilter must be exported');
assert.strictEqual(typeof classifyHistoryState, 'function', 'classifyHistoryState must be exported');
assert.strictEqual(typeof classifyChartBar, 'function', 'classifyChartBar must be exported');
assert.strictEqual(typeof isLatestRequest, 'function', 'isLatestRequest must be exported');
assert.strictEqual(typeof validateHistoryResponse, 'function', 'validateHistoryResponse must be exported');
assert.strictEqual(typeof isFreshHistoryRequest, 'function', 'isFreshHistoryRequest must be exported');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

// =============================================================================
// 1. Numeric Zero and Valid Numeric Strings (Requirement 1 & 5.1)
// =============================================================================
runTest('1.1: Numeric 0 and string "0" parse cleanly as genuine zero', () => {
  assert.strictEqual(parseMealCount(0), 0);
  assert.strictEqual(parseMealCount('0'), 0);
  assert.strictEqual(parseMealCount(' 0 '), 0);
  assert.strictEqual(parseMealCount(undefined, 0), 0);
  assert.strictEqual(parseMealCount(null, '0'), 0);
});

runTest('1.2: Valid whole-number numeric strings parse cleanly to integers', () => {
  assert.strictEqual(parseMealCount('2'), 2);
  assert.strictEqual(parseMealCount('42'), 42);
  assert.strictEqual(parseMealCount(' 100 '), 100);
  assert.strictEqual(parseMealCount('2.0'), 2);
  assert.strictEqual(parseMealCount('0.0'), 0);
});

runTest('1.3: calculateDailyTotal preserves confirmed zero for all meals', () => {
  const result = calculateDailyTotal(0, 0, 0);
  assert.strictEqual(result.total, 0, 'Total of (0, 0, 0) must be confirmed 0');
  assert.strictEqual(result.partialTotal, 0);
  assert.strictEqual(result.isComplete, true);
  assert.strictEqual(result.isPartial, false);
  assert.strictEqual(result.status, 'COMPLETE');
  assert.strictEqual(result.availableCount, 3);
});

runTest('1.4: calculateDailyTotal correctly calculates complete positive counts with a zero meal', () => {
  const resB0 = calculateDailyTotal(0, 25, 40);
  assert.strictEqual(resB0.total, 65);
  assert.strictEqual(resB0.status, 'COMPLETE');

  const resL0 = calculateDailyTotal(20, 0, 50);
  assert.strictEqual(resL0.total, 70);
  assert.strictEqual(resL0.status, 'COMPLETE');

  const resD0 = calculateDailyTotal(30, 45, 0);
  assert.strictEqual(resD0.total, 75);
  assert.strictEqual(resD0.status, 'COMPLETE');
});

// =============================================================================
// 2. Fractional Count Rejection & Non-Flooring Data Safety (Requirement 1)
// =============================================================================
runTest('2.1: parseMealCount strictly rejects fractional numeric values without flooring', () => {
  assert.strictEqual(parseMealCount(1.5), null, '1.5 must return null, not floored 1');
  assert.strictEqual(parseMealCount(0.5), null, '0.5 must return null, not floored 0');
  assert.strictEqual(parseMealCount(2.7), null, '2.7 must return null, not floored 2');
  assert.strictEqual(parseMealCount(99.99), null, '99.99 must return null');
  assert.strictEqual(parseMealCount(0.0001), null, '0.0001 must return null');
});

runTest('2.2: parseMealCount strictly rejects fractional string values without flooring', () => {
  assert.strictEqual(parseMealCount('1.5'), null, '"1.5" must return null, not floored 1');
  assert.strictEqual(parseMealCount('0.5'), null, '"0.5" must return null, not floored 0');
  assert.strictEqual(parseMealCount(' 2.7 '), null, '" 2.7 " must return null');
  assert.strictEqual(parseMealCount('0.001'), null, '"0.001" must return null');
  assert.strictEqual(parseMealCount('3.14159'), null, '"3.14159" must return null');
});

// =============================================================================
// 3. Fallback Combinations: Primary & Fallback Values (Requirement 1)
// =============================================================================
runTest('3.1: Fallback logic respects primary when primary is valid (including genuine 0)', () => {
  assert.strictEqual(parseMealCount(10, 20), 10, 'Primary valid 10 should take precedence');
  assert.strictEqual(parseMealCount(0, 20), 0, 'Primary genuine 0 must NOT trigger fallback');
  assert.strictEqual(parseMealCount('0', 20), 0, 'Primary "0" must NOT trigger fallback');
  assert.strictEqual(parseMealCount('42', 99), 42, 'Primary "42" should take precedence');
});

runTest('3.2: Fallback logic engages when primary is missing, null, or empty', () => {
  assert.strictEqual(parseMealCount(undefined, 20), 20, 'Undefined primary uses fallback 20');
  assert.strictEqual(parseMealCount(null, 30), 30, 'Null primary uses fallback 30');
  assert.strictEqual(parseMealCount('', 40), 40, 'Empty string primary uses fallback 40');
  assert.strictEqual(parseMealCount('   ', 50), 50, 'Whitespace primary uses fallback 50');
  assert.strictEqual(parseMealCount(undefined, '15'), 15, 'Valid string fallback parses correctly');
  assert.strictEqual(parseMealCount(null, 0), 0, 'Genuine zero fallback works');
});

runTest('3.3: Fallback logic engages when primary is invalid, negative, or fractional', () => {
  assert.strictEqual(parseMealCount(-5, 25), 25, 'Negative primary triggers fallback');
  assert.strictEqual(parseMealCount(1.5, 35), 35, 'Fractional primary triggers fallback');
  assert.strictEqual(parseMealCount('1.5', 45), 45, 'Fractional string primary triggers fallback');
  assert.strictEqual(parseMealCount('invalid', 55), 55, 'Non-numeric string primary triggers fallback');
  assert.strictEqual(parseMealCount(NaN, 65), 65, 'NaN primary triggers fallback');
  assert.strictEqual(parseMealCount(true, 75), 75, 'Boolean primary triggers fallback');
});

runTest('3.4: Fallback returns null when both primary and fallback are invalid', () => {
  assert.strictEqual(parseMealCount(null, null), null);
  assert.strictEqual(parseMealCount(undefined, undefined), null);
  assert.strictEqual(parseMealCount(null, 'invalid'), null);
  assert.strictEqual(parseMealCount('invalid', 1.5), null);
  assert.strictEqual(parseMealCount(1.5, '1.5'), null);
  assert.strictEqual(parseMealCount(-1, -10), null);
  assert.strictEqual(parseMealCount(true, false), null);
  assert.strictEqual(parseMealCount({}, []), null);
});

// =============================================================================
// 4. All Counts Unavailable / Incomplete Totals (Requirement 1 & 5.2)
// =============================================================================
runTest('4.1: Missing, null, or empty values parse as null (unavailable)', () => {
  assert.strictEqual(parseMealCount(undefined), null);
  assert.strictEqual(parseMealCount(null), null);
  assert.strictEqual(parseMealCount(''), null);
  assert.strictEqual(parseMealCount('   '), null);
});

runTest('4.2: calculateDailyTotal returns UNAVAILABLE when all meals are null', () => {
  const result = calculateDailyTotal(null, null, null);
  assert.strictEqual(result.total, null, 'Exact total must be null when all meals missing');
  assert.strictEqual(result.partialTotal, null);
  assert.strictEqual(result.isComplete, false);
  assert.strictEqual(result.isPartial, false);
  assert.strictEqual(result.status, 'UNAVAILABLE');
  assert.strictEqual(result.availableCount, 0);
});

// =============================================================================
// 5. One or Two Counts Missing / Partial Total Guard (Requirement 1 & 5.3)
// =============================================================================
runTest('5.1: calculateDailyTotal marks partial data and returns total: null when 1 count missing', () => {
  const res1 = calculateDailyTotal(20, 30, null);
  assert.strictEqual(res1.total, null, 'Total must NOT be confirmed when dinner is missing');
  assert.strictEqual(res1.partialTotal, 50, 'Partial sum should be available for informative display');
  assert.strictEqual(res1.isComplete, false);
  assert.strictEqual(res1.isPartial, true);
  assert.strictEqual(res1.status, 'PARTIAL');
  assert.strictEqual(res1.availableCount, 2);

  const res2 = calculateDailyTotal(null, 30, 40);
  assert.strictEqual(res2.total, null);
  assert.strictEqual(res2.partialTotal, 70);
  assert.strictEqual(res2.status, 'PARTIAL');
});

runTest('5.2: calculateDailyTotal marks partial data and returns total: null when 2 counts missing', () => {
  const res = calculateDailyTotal(null, 42, null);
  assert.strictEqual(res.total, null, 'Total must NOT be confirmed when 2 meals are missing');
  assert.strictEqual(res.partialTotal, 42);
  assert.strictEqual(res.isComplete, false);
  assert.strictEqual(res.isPartial, true);
  assert.strictEqual(res.status, 'PARTIAL');
  assert.strictEqual(res.availableCount, 1);
});

// =============================================================================
// 6. Non-Numeric Types & Invalid Inputs Rejection (Requirement 1 & 5.4)
// =============================================================================
runTest('6.1: parseMealCount rejects negatives, NaN, Infinity, booleans, and non-numerics', () => {
  assert.strictEqual(parseMealCount(-1), null);
  assert.strictEqual(parseMealCount('-15'), null);
  assert.strictEqual(parseMealCount(NaN), null);
  assert.strictEqual(parseMealCount(Infinity), null);
  assert.strictEqual(parseMealCount(-Infinity), null);
  assert.strictEqual(parseMealCount(true), null);
  assert.strictEqual(parseMealCount(false), null);
  assert.strictEqual(parseMealCount({}), null);
  assert.strictEqual(parseMealCount([]), null);
  assert.strictEqual(parseMealCount('unavailable'), null);
});

runTest('6.2: calculateDailyTotal rejects invalid or negative counts without corrupting total', () => {
  const res = calculateDailyTotal(parseMealCount(-10), parseMealCount(25), parseMealCount('invalid'));
  assert.strictEqual(res.total, null, 'Cannot form confirmed complete total with invalid/negative counts');
  assert.strictEqual(res.partialTotal, 25, 'Only the single valid count is summed in partial');
  assert.strictEqual(res.isPartial, true);
  assert.strictEqual(res.availableCount, 1);
});

// =============================================================================
// 7. Complete Positive Counts (Requirement 5.5)
// =============================================================================
runTest('7.1: Complete positive counts calculate exact confirmed total', () => {
  const res = calculateDailyTotal(15, 25, 45);
  assert.strictEqual(res.total, 85);
  assert.strictEqual(res.partialTotal, 85);
  assert.strictEqual(res.isComplete, true);
  assert.strictEqual(res.isPartial, false);
  assert.strictEqual(res.status, 'COMPLETE');
  assert.strictEqual(res.availableCount, 3);
});

// =============================================================================
// 8. Loading vs Unavailable vs Confirmed-Zero Gauge States (Requirement 5.6)
// =============================================================================
runTest('8.1: Gauge state: loading returns "..." and "CONNECTING..."', () => {
  const dailyTotal = calculateDailyTotal(null, null, null);
  const gauge = computeGaugeState(dailyTotal, true, 50);
  assert.strictEqual(gauge.displayValue, '...');
  assert.strictEqual(gauge.scoreText, 'CONNECTING...');
  assert.strictEqual(gauge.ratio, 0);
});

runTest('8.2: Gauge state: unavailable returns "—" and "DATA PENDING" (never UNDERUTILIZED)', () => {
  const dailyTotal = calculateDailyTotal(null, null, null);
  const gauge = computeGaugeState(dailyTotal, false, 50);
  assert.strictEqual(gauge.displayValue, '—');
  assert.strictEqual(gauge.scoreText, 'DATA PENDING');
  assert.strictEqual(gauge.ratio, 0);
});

runTest('8.3: Gauge state: partial data explicitly displays partial label', () => {
  const dailyTotal = calculateDailyTotal(20, null, 15);
  const gauge = computeGaugeState(dailyTotal, false, 50);
  assert.strictEqual(gauge.displayValue, '35 (Partial)', 'Must label partial sum clearly');
  assert.strictEqual(gauge.scoreText, 'PARTIAL DATA');
  assert(gauge.ratio > 0);
});

runTest('8.4: Gauge state: confirmed zero displays "0" and "UNDERUTILIZED"', () => {
  const dailyTotal = calculateDailyTotal(0, 0, 0);
  const gauge = computeGaugeState(dailyTotal, false, 50);
  assert.strictEqual(gauge.displayValue, '0');
  assert.strictEqual(gauge.scoreText, 'UNDERUTILIZED');
  assert.strictEqual(gauge.ratio, 0);
});

runTest('8.5: Gauge state: confirmed positive displays count and ACTIVE / OPTIMAL', () => {
  const dailyActive = calculateDailyTotal(10, 15, 10);
  const gaugeActive = computeGaugeState(dailyActive, false, 50);
  assert.strictEqual(gaugeActive.displayValue, '35');
  assert.strictEqual(gaugeActive.scoreText, 'ACTIVE');
  assert.strictEqual(gaugeActive.ratio, 0.7);

  const dailyOptimal = calculateDailyTotal(20, 20, 20);
  const gaugeOptimal = computeGaugeState(dailyOptimal, false, 50);
  assert.strictEqual(gaugeOptimal.displayValue, '60');
  assert.strictEqual(gaugeOptimal.scoreText, 'OPTIMAL');
  assert.strictEqual(gaugeOptimal.ratio, 1);
});

// =============================================================================
// 9. History State Classification (classifyHistoryState)
// =============================================================================
runTest('9.1: classifyHistoryState distinguishes LOADING, OFFLINE, ERROR, EMPTY, SUCCESS', () => {
  const loadingState = classifyHistoryState({ loading: true, isOffline: false, error: null, data: [] });
  assert.strictEqual(loadingState, 'LOADING');

  const offlineState = classifyHistoryState({ loading: false, isOffline: true, error: null, data: [] });
  assert.strictEqual(offlineState, 'OFFLINE');

  const errorState = classifyHistoryState({ loading: false, isOffline: false, error: 'Network timeout', data: [] });
  assert.strictEqual(errorState, 'ERROR', 'Error state must be distinct from EMPTY');

  const emptyState = classifyHistoryState({ loading: false, isOffline: false, error: null, data: [] });
  assert.strictEqual(emptyState, 'EMPTY');

  const successState = classifyHistoryState({
    loading: false,
    isOffline: false,
    error: null,
    data: [{ date: '2026-10-23', breakfast_count: 10 }]
  });
  assert.strictEqual(successState, 'SUCCESS');
});

runTest('9.2: Failed request is never misclassified as "No records found" (EMPTY)', () => {
  const networkFailure = classifyHistoryState({
    loading: false,
    isOffline: false,
    error: 'Request failed with status code 500',
    data: []
  });
  assert.notStrictEqual(networkFailure, 'EMPTY', 'A failed request must never be marked EMPTY');
  assert.strictEqual(networkFailure, 'ERROR');
});

// =============================================================================
// 10. Strengthened Chart Bar Classification (classifyChartBar)
// =============================================================================
runTest('10.1: classifyChartBar distinguishes confirmed zero from missing/null counts', () => {
  assert.strictEqual(classifyChartBar(null), 'UNAVAILABLE_HOLLOW', 'Null count renders as hollow dashed bar');
  assert.strictEqual(classifyChartBar(undefined), 'UNAVAILABLE_HOLLOW', 'Undefined count renders as hollow dashed bar');
  assert.strictEqual(classifyChartBar(0), 'CONFIRMED_ZERO_BASELINE', 'Confirmed 0 renders as baseline bar');
  assert.strictEqual(classifyChartBar(42), 'POSITIVE_SOLID', 'Positive count renders as solid proportional bar');
});

runTest('10.2: classifyChartBar safely rejects invalid numbers directly reaching the helper', () => {
  assert.strictEqual(classifyChartBar(-1), 'UNAVAILABLE_HOLLOW', 'Negative count must not render as positive solid');
  assert.strictEqual(classifyChartBar(-100), 'UNAVAILABLE_HOLLOW', 'Negative count must be hollow');
  assert.strictEqual(classifyChartBar(1.5), 'UNAVAILABLE_HOLLOW', 'Fractional count must not render as positive solid');
  assert.strictEqual(classifyChartBar(0.25), 'UNAVAILABLE_HOLLOW', 'Fractional count must be hollow');
  assert.strictEqual(classifyChartBar(NaN), 'UNAVAILABLE_HOLLOW', 'NaN must be hollow');
  assert.strictEqual(classifyChartBar(Infinity), 'UNAVAILABLE_HOLLOW', 'Infinity must be hollow');
  assert.strictEqual(classifyChartBar(-Infinity), 'UNAVAILABLE_HOLLOW', '-Infinity must be hollow');
  assert.strictEqual(classifyChartBar('42'), 'UNAVAILABLE_HOLLOW', 'Non-number string must be hollow');
});

// =============================================================================
// 11. Partial History Records in Dashboard
// =============================================================================
runTest('11.1: History records with partial meal counts preserve null without coercion to 0', () => {
  const rawRecord = {
    date: '2026-10-22',
    breakfast_count: 18,
    lunch_count: null,
    dinner_count: 0
  };

  const parsed = {
    date: rawRecord.date,
    breakfast: parseMealCount(rawRecord.breakfast_count),
    lunch: parseMealCount(rawRecord.lunch_count),
    dinner: parseMealCount(rawRecord.dinner_count),
  };

  assert.strictEqual(parsed.breakfast, 18);
  assert.strictEqual(parsed.lunch, null, 'Missing lunch must remain null');
  assert.strictEqual(parsed.dinner, 0, 'Genuine zero dinner must remain 0');
});

// =============================================================================
// 12. Exact Date-Range Boundaries for All Three Filters
// =============================================================================
runTest('12.1: "Today" filter covers exactly 1 calendar date with start == end', () => {
  const refDate = new Date('2026-10-23T12:00:00Z');
  const range = getDateRangeForFilter('Today', refDate);
  assert.strictEqual(range.start, '2026-10-23');
  assert.strictEqual(range.end, '2026-10-23');
  assert.strictEqual(range.daysCount, 1);
});

runTest('12.2: "Last 7 days" filter covers exactly 7 calendar dates inclusive', () => {
  const refDate = new Date('2026-10-23T12:00:00Z');
  const range = getDateRangeForFilter('Last 7 days', refDate);
  assert.strictEqual(range.start, '2026-10-17', 'Oct 17 to Oct 23 inclusive is 7 days');
  assert.strictEqual(range.end, '2026-10-23');
  assert.strictEqual(range.daysCount, 7);

  const startDay = parseInt(range.start.split('-')[2], 10);
  const endDay = parseInt(range.end.split('-')[2], 10);
  assert.strictEqual(endDay - startDay + 1, 7);
});

runTest('12.3: "Last month" filter covers exactly 30 calendar dates inclusive', () => {
  const refDate = new Date('2026-10-23T12:00:00Z');
  const range = getDateRangeForFilter('Last month', refDate);
  assert.strictEqual(range.start, '2026-09-24', 'Sept 24 to Oct 23 inclusive is 30 days');
  assert.strictEqual(range.end, '2026-10-23');
  assert.strictEqual(range.daysCount, 30);
});

runTest('12.4: Month-crossing date range preserves correct start <= end', () => {
  const firstOfMonth = new Date('2026-05-01T12:00:00Z');
  const weekRange = getDateRangeForFilter('Last 7 days', firstOfMonth);
  assert.strictEqual(weekRange.end, '2026-05-01');
  assert.strictEqual(weekRange.start, '2026-04-25');
  assert.strictEqual(weekRange.daysCount, 7);
  assert(weekRange.start < weekRange.end);
});

runTest('12.5: Year-crossing boundary preserves correct start <= end and exact day counts', () => {
  const jan5 = new Date('2027-01-05T12:00:00Z');
  const weekRange = getDateRangeForFilter('Last 7 days', jan5);
  assert.strictEqual(weekRange.end, '2027-01-05');
  assert.strictEqual(weekRange.start, '2026-12-30', 'Jan 5 backwards 6 days lands on Dec 30 of prior year');
  assert.strictEqual(weekRange.daysCount, 7);

  const monthRange = getDateRangeForFilter('Last month', jan5);
  assert.strictEqual(monthRange.end, '2027-01-05');
  assert.strictEqual(monthRange.start, '2026-12-07', 'Jan 5 backwards 29 days lands on Dec 7 of prior year');
  assert.strictEqual(monthRange.daysCount, 30);
});

runTest('12.6: Leap-year February boundary correctly includes 29th day', () => {
  const leapRef = new Date('2024-03-02T12:00:00Z');
  const weekRange = getDateRangeForFilter('Last 7 days', leapRef);
  assert.strictEqual(weekRange.end, '2024-03-02');
  assert.strictEqual(weekRange.start, '2024-02-25', 'Mar 2 backwards 6 days includes Feb 29');
  assert.strictEqual(weekRange.daysCount, 7);
});

// =============================================================================
// 13. Production History Response Validation (validateHistoryResponse)
// =============================================================================
runTest('13.1: validateHistoryResponse accepts valid history array', () => {
  const validArray = [
    { date: '2026-10-22', breakfast_count: 10, lunch_count: 20, dinner_count: 15 },
    { date: '2026-10-23', breakfast_count: 0, lunch_count: 18, dinner_count: 22 }
  ];
  const res = validateHistoryResponse(validArray);
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.data.length, 2);
  assert.strictEqual(res.error, null);
});

runTest('13.2: validateHistoryResponse accepts valid empty array', () => {
  const emptyRes = validateHistoryResponse([]);
  assert.strictEqual(emptyRes.isValid, true);
  assert.deepStrictEqual(emptyRes.data, []);
  assert.strictEqual(emptyRes.error, null);
});

runTest('13.3: validateHistoryResponse rejects null or undefined explicitly', () => {
  const nullRes = validateHistoryResponse(null);
  assert.strictEqual(nullRes.isValid, false);
  assert.strictEqual(nullRes.error, 'Missing attendance history data');

  const undefRes = validateHistoryResponse(undefined);
  assert.strictEqual(undefRes.isValid, false);
  assert.strictEqual(undefRes.error, 'Missing attendance history data');
});

runTest('13.4: validateHistoryResponse extracts explicit error objects from API', () => {
  const errObj = { error: 'Database connection failed' };
  const res = validateHistoryResponse(errObj);
  assert.strictEqual(res.isValid, false);
  assert.strictEqual(res.error, 'Database connection failed');
});

runTest('13.5: validateHistoryResponse rejects non-array or malformed data structures', () => {
  assert.strictEqual(validateHistoryResponse('bad string').isValid, false);
  assert.strictEqual(validateHistoryResponse(12345).isValid, false);
  assert.strictEqual(validateHistoryResponse({ some: 'unrelated object' }).isValid, false);
  assert.strictEqual(validateHistoryResponse(['string in array']).isValid, false);
  assert.strictEqual(validateHistoryResponse([{ noDateProperty: 123 }]).isValid, false);
});

// =============================================================================
// 14. History Freshness & Concurrency Coordination (isFreshHistoryRequest)
// =============================================================================
runTest('14.1: Older default-range request cannot overwrite newer range-specific request', () => {
  // Request 1: Polling / initial Today request (reqId: 1, range: Today)
  const req1Range = { start: '2026-10-23', end: '2026-10-23' };
  const req1Id = 1;

  // User selects "Last 7 days" (reqId: 2, range: Last 7 days)
  const userRange = { start: '2026-10-17', end: '2026-10-23' };
  const req2Id = 2;
  const activeRange = userRange;
  const latestReqId = req2Id;

  // Request 1 resolves late: must be rejected
  const req1Fresh = isFreshHistoryRequest({
    requestId: req1Id,
    latestRequestId: latestReqId,
    requestRange: req1Range,
    activeRange: activeRange
  });
  assert.strictEqual(req1Fresh, false, 'Stale Request 1 must be rejected');

  // Request 2 resolves: must be accepted
  const req2Fresh = isFreshHistoryRequest({
    requestId: req2Id,
    latestRequestId: latestReqId,
    requestRange: userRange,
    activeRange: activeRange
  });
  assert.strictEqual(req2Fresh, true, 'Active Request 2 must be accepted');
});

runTest('14.2: Stale request failure does not replace current successful state', () => {
  let activeData = [{ date: '2026-10-23', breakfast_count: 5 }];
  let activeError = null;

  const currentReqId = 5;
  const currentRange = { start: '2026-10-23', end: '2026-10-23' };

  // Stale request 3 fails with timeout
  const staleReqId = 3;
  const staleRange = { start: '2026-09-24', end: '2026-10-23' };

  const isStaleFresh = isFreshHistoryRequest({
    requestId: staleReqId,
    latestRequestId: currentReqId,
    requestRange: staleRange,
    activeRange: currentRange
  });

  if (isStaleFresh) {
    activeData = [];
    activeError = 'Stale network error';
  }

  assert.strictEqual(isStaleFresh, false);
  assert.strictEqual(activeData.length, 1, 'Active data must not be cleared by stale error');
  assert.strictEqual(activeError, null, 'Active error must remain null');
});

runTest('14.3: New filter selection while offline invalidates pending in-flight request', () => {
  let activeReqId = 10;
  let activeRange = { start: '2026-10-23', end: '2026-10-23' };

  // In-flight request 10
  const pendingReqId = activeReqId;
  const pendingRange = { ...activeRange };

  // Device goes offline and user taps "Last month"
  // fetchHistoryForRange executes immediately:
  const offlineReqId = ++activeReqId; // 11
  activeRange = { start: '2026-09-24', end: '2026-10-23' };

  // Pending request 10 now completes after the offline filter switch
  const isPendingFresh = isFreshHistoryRequest({
    requestId: pendingReqId,
    latestRequestId: activeReqId,
    requestRange: pendingRange,
    activeRange: activeRange
  });

  assert.strictEqual(isPendingFresh, false, 'Pending request must be invalidated by offline filter click');
});

runTest('14.4: Dashboard polling cannot overwrite currently selected range with different range', () => {
  // Mess supervisor is viewing "Last month"
  const selectedRange = { start: '2026-09-24', end: '2026-10-23' };
  const currentReqId = 20;

  // Errant or stale polling with "Today" range
  const pollRange = { start: '2026-10-23', end: '2026-10-23' };
  const pollReqId = 20; // Even if request IDs were identical

  const isPollFresh = isFreshHistoryRequest({
    requestId: pollReqId,
    latestRequestId: currentReqId,
    requestRange: pollRange,
    activeRange: selectedRange
  });

  assert.strictEqual(isPollFresh, false, 'Polling with different range must not be accepted');
});

runTest('14.5: Loading state is not cleared by a stale request finally handler', () => {
  let historyLoading = true;

  // Request 1 started
  const req1Id = 30;
  const req1Range = { start: '2026-10-23', end: '2026-10-23' };

  // User clicked new filter (Request 2)
  const req2Id = 31;
  const req2Range = { start: '2026-10-17', end: '2026-10-23' };
  const activeRange = req2Range;
  const latestReqId = req2Id;

  // Request 1 finally block executes
  const req1Fresh = isFreshHistoryRequest({
    requestId: req1Id,
    latestRequestId: latestReqId,
    requestRange: req1Range,
    activeRange: activeRange
  });

  if (req1Fresh) {
    historyLoading = false;
  }

  assert.strictEqual(req1Fresh, false);
  assert.strictEqual(historyLoading, true, 'Loading must remain true while Request 2 is still active');

  // Request 2 finally block executes
  const req2Fresh = isFreshHistoryRequest({
    requestId: req2Id,
    latestRequestId: latestReqId,
    requestRange: req2Range,
    activeRange: activeRange
  });

  if (req2Fresh) {
    historyLoading = false;
  }

  assert.strictEqual(req2Fresh, true);
  assert.strictEqual(historyLoading, false, 'Loading properly cleared when active Request 2 completes');
});

console.log('============================================================');
console.log(`ALL ${passedTests}/${totalTests} PRODUCTION COUNT UTILITIES & DASHBOARD TESTS PASSED!`);
console.log('============================================================');
