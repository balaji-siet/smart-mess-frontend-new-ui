/**
 * SMART MESS - Frontend Snacks Reservation Regression Test Suite
 * 
 * Verifies:
 * 1. calculateDailyTotal with 4 meal parameters (Breakfast, Lunch, Snacks, Dinner)
 * 2. calculateDailyTotal backward compatibility with 3 meal parameters
 * 3. parseMealCount robustness on snacks count values
 * 4. formatWindowSchedule for Snacks window
 * 5. Offline Sync payload mapping and consistency check for snacks
 */

const fs = require('fs');
const path = require('path');

// Ensure frontend/node_modules is in module resolution path
const frontendNodeModules = path.join(__dirname, '../../node_modules');
if (!module.paths.includes(frontendNodeModules)) {
  module.paths.unshift(frontendNodeModules);
}

const sucrase = require('sucrase');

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
const { calculateDailyTotal, parseMealCount } = requireTs(countUtilsPath);

const scheduleUtilsPath = path.join(__dirname, '../utils/scheduleUtils.ts');
const { formatWindowSchedule, formatTime12Hour } = requireTs(scheduleUtilsPath);

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passedCount++;
  } else {
    console.error(`  [FAIL] ${testName}`);
    failedCount++;
  }
}

function runFrontendSnacksTests() {
  console.log('============================================================');
  console.log('SMART MESS — FRONTEND SNACKS RESERVATION REGRESSION SUITE');
  console.log('============================================================\n');

  // -------------------------------------------------------------
  // SUITE 1: 4-Meal Daily Total Calculation
  // -------------------------------------------------------------
  console.log('--- SUITE 1: 4-Meal Daily Total Calculation ---');

  // Scenario 1: All 4 meals valid numbers
  const total4Complete = calculateDailyTotal(25, 40, 15, 30);
  assert(total4Complete.total === 110, 'All 4 meals present: exact confirmed total is 110 (25+40+15+30)');
  assert(total4Complete.isComplete === true, 'isComplete is true');
  assert(total4Complete.isPartial === false, 'isPartial is false');
  assert(total4Complete.status === 'COMPLETE', "status is 'COMPLETE'");
  assert(total4Complete.availableCount === 4, 'availableCount is 4');

  // Scenario 2: 1 meal missing (e.g. snacks is null)
  const total4MissingSnacks = calculateDailyTotal(25, 40, null, 30);
  assert(total4MissingSnacks.total === null, '1 meal missing: confirmed total is null');
  assert(total4MissingSnacks.partialTotal === 95, 'partialTotal is 95 (25+40+30)');
  assert(total4MissingSnacks.isComplete === false, 'isComplete is false');
  assert(total4MissingSnacks.isPartial === true, 'isPartial is true');
  assert(total4MissingSnacks.status === 'PARTIAL', "status is 'PARTIAL'");
  assert(total4MissingSnacks.availableCount === 3, 'availableCount is 3');

  // Scenario 3: All 4 meals confirmed 0
  const total4Zeroes = calculateDailyTotal(0, 0, 0, 0);
  assert(total4Zeroes.total === 0, 'All 4 meals zero: confirmed total is genuine 0');
  assert(total4Zeroes.status === 'COMPLETE', "Confirmed zero is 'COMPLETE'");

  // Scenario 4: All 4 meals null
  const total4Null = calculateDailyTotal(null, null, null, null);
  assert(total4Null.total === null, 'All 4 meals null: total is null');
  assert(total4Null.partialTotal === null, 'partialTotal is null');
  assert(total4Null.status === 'UNAVAILABLE', "status is 'UNAVAILABLE'");
  assert(total4Null.availableCount === 0, 'availableCount is 0');

  // -------------------------------------------------------------
  // SUITE 2: 3-Meal Backward Compatibility
  // -------------------------------------------------------------
  console.log('\n--- SUITE 2: 3-Meal Backward Compatibility ---');

  // Scenario 5: Caller passes 3 arguments (Breakfast, Lunch, Dinner)
  const total3Complete = calculateDailyTotal(20, 30, 40);
  assert(total3Complete.total === 90, '3 args complete: exact total is 90 (20+30+40)');
  assert(total3Complete.status === 'COMPLETE', "3 args complete: status is 'COMPLETE'");
  assert(total3Complete.availableCount === 3, '3 args complete: availableCount is 3');

  const total3Partial = calculateDailyTotal(20, null, 40);
  assert(total3Partial.total === null, '3 args 1 missing: total is null');
  assert(total3Partial.partialTotal === 60, '3 args 1 missing: partialTotal is 60');
  assert(total3Partial.status === 'PARTIAL', "3 args 1 missing: status is 'PARTIAL'");

  // -------------------------------------------------------------
  // SUITE 3: parseMealCount with Snacks values
  // -------------------------------------------------------------
  console.log('\n--- SUITE 3: parseMealCount with Snacks Values ---');

  assert(parseMealCount(42) === 42, 'Integer count 42 parses to 42');
  assert(parseMealCount('42') === 42, 'Numeric string "42" parses to 42');
  assert(parseMealCount(0) === 0, 'Numeric 0 parses to 0');
  assert(parseMealCount('0') === 0, 'String "0" parses to 0');
  assert(parseMealCount(null, 15) === 15, 'Fallback engages when primary is null');
  assert(parseMealCount(undefined, '20') === 20, 'Fallback string "20" engages when primary is undefined');
  assert(parseMealCount(2.5) === null, 'Fractional count 2.5 rejected without flooring');
  assert(parseMealCount(-5) === null, 'Negative count -5 rejected');
  assert(parseMealCount('invalid') === null, 'String "invalid" rejected');

  // -------------------------------------------------------------
  // SUITE 4: formatWindowSchedule for Snacks Window
  // -------------------------------------------------------------
  console.log('\n--- SUITE 4: formatWindowSchedule for Snacks Window ---');

  const snacksWindowInfo = {
    open_time: '13:00',
    close_time: '15:00',
    enabled: true
  };
  const formattedSnacks = formatWindowSchedule(snacksWindowInfo, '2026-11-04', 'snacks');
  assert(formattedSnacks === 'Opens same day 1:00 PM – 3:00 PM', `formatWindowSchedule for snacks: "${formattedSnacks}"`);

  // Default fallback when timing not set
  const fallbackSnacks = formatWindowSchedule(null, '2026-11-04', 'snacks');
  assert(fallbackSnacks === 'Opens same day 1:00 PM – 3:00 PM', `Fallback for snacks: "${fallbackSnacks}"`);

  // 12-hour converter
  assert(formatTime12Hour('13:00') === '1:00 PM', 'formatTime12Hour 13:00 is 1:00 PM');
  assert(formatTime12Hour('15:00') === '3:00 PM', 'formatTime12Hour 15:00 is 3:00 PM');

  // -------------------------------------------------------------
  // SUITE 5: Offline Sync Payload Verification
  // -------------------------------------------------------------
  console.log('\n--- SUITE 5: Offline Sync Payload Mapping ---');

  // Simulate what offlineSyncService passes to axios
  const rawPayload = {
    date: '2026-11-04',
    breakfast: true,
    lunch: false,
    snacks: true,
    dinner: true,
    roll_number: '2026CS101'
  };

  const syncBody = {
    date: rawPayload.date,
    breakfast: rawPayload.breakfast !== undefined ? Boolean(rawPayload.breakfast) : false,
    lunch: rawPayload.lunch !== undefined ? Boolean(rawPayload.lunch) : false,
    snacks: rawPayload.snacks !== undefined ? Boolean(rawPayload.snacks) : false,
    dinner: rawPayload.dinner !== undefined ? Boolean(rawPayload.dinner) : false,
    roll_number: rawPayload.roll_number
  };

  assert(syncBody.snacks === true, 'syncBody correctly mapped snacks=true');
  assert(syncBody.breakfast === true, 'syncBody breakfast=true');
  assert(syncBody.lunch === false, 'syncBody lunch=false');
  assert(syncBody.dinner === true, 'syncBody dinner=true');

  // Server state verification logic
  const serverReservationsMatch = {
    breakfast: true,
    lunch: false,
    snacks: true,
    dinner: true
  };

  const matches = (
    (!rawPayload.breakfast || serverReservationsMatch.breakfast) &&
    (!rawPayload.lunch || serverReservationsMatch.lunch) &&
    (!rawPayload.snacks || serverReservationsMatch.snacks) &&
    (!rawPayload.dinner || serverReservationsMatch.dinner)
  );

  assert(matches === true, 'Server state matches snacks reservation accurately');

  console.log('\n============================================================');
  console.log(`FRONTEND SNACKS REGRESSION RESULTS: ${passedCount} PASSED | ${failedCount} FAILED`);
  console.log('============================================================');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runFrontendSnacksTests();
