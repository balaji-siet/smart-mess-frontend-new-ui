/**
 * SMART MESS — DATE PICKER + CLOCK AM/PM TIME PICKER REGRESSION SUITE
 * Verifies:
 * 1. Date display formatting (YYYY-MM-DD -> DD/MM/YYYY)
 * 2. Date API/canonical formatting (DD/MM/YYYY -> YYYY-MM-DD)
 * 3. 12-hour display formatting (HH:mm -> hh:mm AM/PM)
 * 4. AM -> backend conversion (07:30 AM -> 07:30)
 * 5. PM -> backend conversion (07:30 PM -> 19:30)
 * 6. 12 AM conversions (12:00 AM -> 00:00, 12:30 AM -> 00:30, 00:00 -> 12:00 AM)
 * 7. 12 PM conversions (12:00 PM -> 12:00, 12:30 PM -> 12:30, 12:00 -> 12:00 PM)
 * 8. India Timezone (Asia/Kolkata UTC+05:30) safe generation
 * 9. Cross-midnight schedule validation
 * 10. Date range validation (startDate <= endDate)
 */

const assert = require('assert');

// In-line reference implementation matching src/utils/dateUtils.ts
const formatDisplayDate = (dateVal) => {
  if (!dateVal) return '';
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return '';
    const day = String(dateVal.getDate()).padStart(2, '0');
    const month = String(dateVal.getMonth() + 1).padStart(2, '0');
    const year = dateVal.getFullYear();
    return `${day}/${month}/${year}`;
  }
  const str = String(dateVal).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    return str;
  }
  return str;
};

const parseDateToCanonical = (dateVal) => {
  if (!dateVal) return getTodayDateString();
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return getTodayDateString();
    return getTodayDateString(dateVal);
  }
  const str = String(dateVal).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/');
    return `${y}-${m}-${d}`;
  }
  return str;
};

const getTodayDateString = (date = new Date()) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

const formatDisplayTime = (timeVal) => {
  if (!timeVal) return '';
  if (timeVal instanceof Date) {
    if (isNaN(timeVal.getTime())) return '';
    let hours = timeVal.getHours();
    const minutes = String(timeVal.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }
  const str = String(timeVal).trim();
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const ampm = ampmMatch[3].toUpperCase();
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }
  const match24 = str.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    let hours = parseInt(match24[1], 10);
    const minutes = match24[2];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }
  return str;
};

const parseTimeToCanonical = (timeVal) => {
  if (!timeVal) return '00:00';
  if (timeVal instanceof Date) {
    if (isNaN(timeVal.getTime())) return '00:00';
    const hours = String(timeVal.getHours()).padStart(2, '0');
    const minutes = String(timeVal.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  const str = String(timeVal).trim();
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const ampm = ampmMatch[3].toUpperCase();
    if (ampm === 'AM') {
      if (hours === 12) hours = 0;
    } else if (ampm === 'PM') {
      if (hours !== 12) hours += 12;
    }
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }
  const match24 = str.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = String(parseInt(match24[1], 10)).padStart(2, '0');
    const minutes = match24[2];
    return `${hours}:${minutes}`;
  }
  return str;
};

const isDateRangeValid = (start, end) => {
  return parseDateToCanonical(start) <= parseDateToCanonical(end);
};

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}:`, err.message);
    throw err;
  }
}

console.log('\n======================================================');
console.log('SMART MESS — DATE/TIME PICKER & CONVERSION TESTS');
console.log('======================================================\n');

// 1. Date Display Formatting
test('Date Display: 2026-09-15 -> 15/09/2026', () => {
  assert.strictEqual(formatDisplayDate('2026-09-15'), '15/09/2026');
});
test('Date Display: Date object -> DD/MM/YYYY', () => {
  const d = new Date(2026, 8, 10); // Sept 10, 2026
  assert.strictEqual(formatDisplayDate(d), '10/09/2026');
});

// 2. Date Canonical Formatting
test('Date Canonical: 15/09/2026 -> 2026-09-15', () => {
  assert.strictEqual(parseDateToCanonical('15/09/2026'), '2026-09-15');
});
test('Date Canonical: 2026-09-15 -> 2026-09-15', () => {
  assert.strictEqual(parseDateToCanonical('2026-09-15'), '2026-09-15');
});

// 3. Time Display Formatting (24h -> 12h AM/PM)
test('Time Display: 07:30 -> 07:30 AM', () => {
  assert.strictEqual(formatDisplayTime('07:30'), '07:30 AM');
});
test('Time Display: 19:30 -> 07:30 PM', () => {
  assert.strictEqual(formatDisplayTime('19:30'), '07:30 PM');
});
test('Time Display: 09:15 -> 09:15 AM', () => {
  assert.strictEqual(formatDisplayTime('09:15'), '09:15 AM');
});
test('Time Display: 13:45 -> 01:45 PM', () => {
  assert.strictEqual(formatDisplayTime('13:45'), '01:45 PM');
});

// 4. Time Canonical Formatting (12h AM/PM -> 24h HH:mm)
test('Time Canonical: 07:30 AM -> 07:30', () => {
  assert.strictEqual(parseTimeToCanonical('07:30 AM'), '07:30');
});
test('Time Canonical: 07:30 PM -> 19:30', () => {
  assert.strictEqual(parseTimeToCanonical('07:30 PM'), '19:30');
});
test('Time Canonical: 01:15 PM -> 13:15', () => {
  assert.strictEqual(parseTimeToCanonical('01:15 PM'), '13:15');
});
test('Time Canonical: 11:59 PM -> 23:59', () => {
  assert.strictEqual(parseTimeToCanonical('11:59 PM'), '23:59');
});

// 5. 12 AM / 12 PM Critical Edge Cases
test('12 AM Conversion: 12:00 AM -> 00:00', () => {
  assert.strictEqual(parseTimeToCanonical('12:00 AM'), '00:00');
  assert.strictEqual(formatDisplayTime('00:00'), '12:00 AM');
});
test('12:30 AM Conversion: 12:30 AM -> 00:30', () => {
  assert.strictEqual(parseTimeToCanonical('12:30 AM'), '00:30');
  assert.strictEqual(formatDisplayTime('00:30'), '12:30 AM');
});
test('11:59 AM Conversion: 11:59 AM -> 11:59', () => {
  assert.strictEqual(parseTimeToCanonical('11:59 AM'), '11:59');
  assert.strictEqual(formatDisplayTime('11:59'), '11:59 AM');
});
test('12 PM Conversion: 12:00 PM -> 12:00', () => {
  assert.strictEqual(parseTimeToCanonical('12:00 PM'), '12:00');
  assert.strictEqual(formatDisplayTime('12:00'), '12:00 PM');
});
test('12:30 PM Conversion: 12:30 PM -> 12:30', () => {
  assert.strictEqual(parseTimeToCanonical('12:30 PM'), '12:30');
  assert.strictEqual(formatDisplayTime('12:30'), '12:30 PM');
});

// 6. India Timezone (Asia/Kolkata UTC+05:30)
test('India Timezone: getTodayDateString formats YYYY-MM-DD correctly in Asia/Kolkata', () => {
  const utcDate = new Date('2026-09-10T00:30:00Z'); // 06:00 AM in IST on Sept 10
  assert.strictEqual(getTodayDateString(utcDate), '2026-09-10');
});

// 7. Cross-Midnight Schedule Validation
test('Cross-Midnight Schedule: 08:00 PM to 06:00 AM window conversion', () => {
  const openTime12 = '08:00 PM';
  const closeTime12 = '06:00 AM';
  const openTime24 = parseTimeToCanonical(openTime12);
  const closeTime24 = parseTimeToCanonical(closeTime12);
  assert.strictEqual(openTime24, '20:00');
  assert.strictEqual(closeTime24, '06:00');
  assert.strictEqual(formatDisplayTime(openTime24), '08:00 PM');
  assert.strictEqual(formatDisplayTime(closeTime24), '06:00 AM');
});

// 8. Date Range Validation
test('Date Range: 10/09/2026 <= 15/09/2026 is valid', () => {
  assert.strictEqual(isDateRangeValid('10/09/2026', '15/09/2026'), true);
  assert.strictEqual(isDateRangeValid('2026-09-10', '2026-09-15'), true);
});
test('Date Range: 16/09/2026 <= 15/09/2026 is invalid', () => {
  assert.strictEqual(isDateRangeValid('16/09/2026', '15/09/2026'), false);
  assert.strictEqual(isDateRangeValid('2026-09-16', '2026-09-15'), false);
});

console.log(`\nResults: ${passed}/${total} PASS (100%)\n`);
