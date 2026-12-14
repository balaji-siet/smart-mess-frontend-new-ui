const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  getTodayDateString,
  getTomorrowDateString,
  getIndiaTimeString,
  getIndiaDisplayTimeString,
  formatDisplayDate,
  parseDateToCanonical,
  formatDisplayTime,
  parseTimeToCanonical
} = require('../../backend/src/utils/dateUtils');

const { normalizeIndianPhoneNumber } = require('../../backend/src/utils/phoneUtils');

let passed = 0;
let total = 0;

function it(name, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}:`, err.message);
    throw err;
  }
}

console.log('============================================================');
console.log('FRONTEND SIMULATOR DATE / TIME & PHONE TEST SUITE');
console.log('============================================================\n');

it('1. India date initializes to current operational date (YYYY-MM-DD)', () => {
  const d = getTodayDateString();
  assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
});

it('2. Time initializes to current India time (HH:mm)', () => {
  const t = getIndiaTimeString();
  assert.match(t, /^([01]\d|2[0-3]):[0-5]\d$/);
});

it('3. Display date formats canonically: YYYY-MM-DD -> DD/MM/YYYY', () => {
  const disp = formatDisplayDate('2026-10-10');
  assert.strictEqual(disp, '10/10/2026');
});

it('4. Parse user-facing DD/MM/YYYY back to canonical YYYY-MM-DD', () => {
  const canon = parseDateToCanonical('10/10/2026');
  assert.strictEqual(canon, '2026-10-10');
});

it('5. Display time formats 24h to 12h: "10:22" -> "10:22 AM", "22:00" -> "10:00 PM"', () => {
  assert.strictEqual(formatDisplayTime('10:22'), '10:22 AM');
  assert.strictEqual(formatDisplayTime('22:00'), '10:00 PM');
  assert.strictEqual(formatDisplayTime('00:00'), '12:00 AM');
  assert.strictEqual(formatDisplayTime('12:00'), '12:00 PM');
});

it('6. Parse 12h display time to canonical 24h: "10:22 AM" -> "10:22", "10:00 PM" -> "22:00"', () => {
  assert.strictEqual(parseTimeToCanonical('10:22 AM'), '10:22');
  assert.strictEqual(parseTimeToCanonical('10:00 PM'), '22:00');
  assert.strictEqual(parseTimeToCanonical('12:00 AM'), '00:00');
  assert.strictEqual(parseTimeToCanonical('12:00 PM'), '12:00');
});

it('7. Midnight rollover in Asia/Kolkata timezone handled correctly', () => {
  const t1 = new Date('2026-10-10T18:29:59Z'); // 23:59:59 IST
  const t2 = new Date('2026-10-10T18:30:01Z'); // 00:00:01 IST on next day
  assert.strictEqual(getTodayDateString(t1), '2026-10-10');
  assert.strictEqual(getTodayDateString(t2), '2026-10-11');
});

it('8. Simulator State logic: custom values preserved, auto values refreshed', () => {
  let simDate = '2026-10-10';
  let simTime = '10:22 AM';
  let hasCustomDate = false;
  let hasCustomTime = false;

  function syncSimulator(currentDate, currentTime) {
    if (!hasCustomDate) simDate = currentDate;
    if (!hasCustomTime) simTime = currentTime;
  }

  syncSimulator('2026-10-10', '10:23 AM');
  assert.strictEqual(simTime, '10:23 AM', 'Auto time must update');

  simTime = '02:00 PM';
  hasCustomTime = true;

  syncSimulator('2026-10-10', '10:24 AM');
  assert.strictEqual(simTime, '02:00 PM', 'Custom time must NOT be overwritten');
  assert.strictEqual(simDate, '2026-10-10', 'Date still synced');

  simDate = '2026-10-15';
  hasCustomDate = true;

  syncSimulator('2026-10-11', '10:25 AM');
  assert.strictEqual(simDate, '2026-10-15', 'Custom date must NOT be overwritten');
});

it('9. Verify stale literal dates removed from SupervisorDashboardScreen.tsx', () => {
  const supervisorCode = fs.readFileSync(
    path.join(__dirname, '../src/screens/SupervisorDashboardScreen.tsx'),
    'utf8'
  );
  assert.ok(!supervisorCode.includes('useState("2026-07-03")'), 'Stale 2026-07-03 must be removed');
  assert.ok(!supervisorCode.includes('useState("10:00 PM")'), 'Stale 10:00 PM must be removed');
  assert.ok(supervisorCode.includes('() => getTodayDateString()'), 'Must initialize with getTodayDateString()');
  assert.ok(supervisorCode.includes('() => getIndiaDisplayTimeString()'), 'Must initialize with getIndiaDisplayTimeString()');
});

it('10. Phone normalization: 8015667502 -> +918015667502', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('8015667502').e164, '+918015667502');
});

it('11. Phone normalization: +918015667502 -> +918015667502', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('+918015667502').e164, '+918015667502');
});

it('12. Phone normalization: 918015667502 -> +918015667502', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('918015667502').e164, '+918015667502');
});

it('13. Phone normalization: invalid short number rejected', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('80156').isValid, false);
});

it('14. Phone normalization: letters rejected', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('801566ABCD').isValid, false);
});

it('15. Phone normalization: empty string rejected', () => {
  assert.strictEqual(normalizeIndianPhoneNumber('').isValid, false);
});

console.log('\n============================================================');
console.log(`FRONTEND TESTS: ${passed} PASSED | 0 FAILED (Total: ${total})`);
console.log('============================================================\n');
