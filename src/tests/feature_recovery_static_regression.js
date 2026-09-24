const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${label}`);
}

console.log('============================================================');
console.log('SMART MESS - OLD UI FEATURE RECOVERY STATIC REGRESSION');
console.log('============================================================');

test('student dashboard exposes required student routes and password modal', () => {
  const home = read('src/screens/HomeScreen.tsx');
  assert(home.includes("navigation.navigate('Reservation')"));
  assert(home.includes("navigation.navigate('Attendance')"));
  assert(home.includes('ChangePasswordModal'));

  // 1. Meal Reservation Section (as it was before: Meal Reservations action card)
  assert(home.includes('Meal Reservations'), 'HomeScreen must contain Meal Reservations card');
  assert(!home.includes("TODAY'S MEALS"), "HomeScreen must NOT contain TODAY'S MEALS section");

  // 2. Leaderboard Section
  assert(home.includes("Top Hostel Participants"), 'HomeScreen must contain Top Hostel Participants leaderboard');
  assert(home.includes("leaderboard"), 'HomeScreen must track leaderboard state');

  // 3. Feedback / Rate Today's Food Section
  assert(home.includes("Rate Today's Food"), 'HomeScreen must contain Rate Today\'s Food');
  assert(home.includes('expo-image-picker'), 'HomeScreen must import expo-image-picker');
  assert(home.includes('pickImage'), 'HomeScreen must provide photo upload capability');

  // Dashboard must NOT render quick-action cards, supervisor buttons, or analytics
  assert(!home.includes('quickActionsRow'), 'HomeScreen must NOT contain quick actions row');
  assert(!home.includes("quickActionLabel"), 'HomeScreen must NOT contain quick action labels');
  assert(!home.includes('supervisorBtn'), 'HomeScreen must NOT contain supervisor button');
  assert(!home.includes('WasteAnalytics'), 'HomeScreen must NOT contain waste analytics');
});


test('supervisor dashboard exposes all management routes and password modal', () => {
  const dashboard = read('src/screens/SupervisorDashboardScreen.tsx');
  [
    'MenuManagement',
    'ReservationSchedule',
    'NfcAttendanceDashboard',
    'NonAttendingStudents',
    'AttendanceReports',
    'WasteAnalytics',
    'StudentManagement',
    'Leaderboard',
    'Attendance',
    'Diagnostics',
    'Home',
  ].forEach(route => assert(dashboard.includes(`navigation.navigate('${route}')`), route));
  assert(dashboard.includes('ChangePasswordModal'));
  assert(dashboard.includes('feedbackStatusBadge'));
  assert(dashboard.includes('photoPlaceholder'));
});

test('central demo data covers menu, schedule, sms, feedback, charts, reports, roster', () => {
  const demo = read('src/data/demoData.ts');
  [
    'DEMO_STUDENTS',
    'DEMO_SUPERVISOR_TODAY_COUNTS',
    'DEMO_SUPERVISOR_RESERVATIONS',
    'DEMO_HISTORY_CHART',
    'DEMO_FEEDBACK_LIST',
    'DEMO_FEEDBACK_SUMMARY',
    'DEMO_FEEDBACK_PHOTO_PLACEHOLDER',
    'DEMO_WASTE_ANALYTICS',
    'DEMO_NON_ATTENDING_STUDENTS',
    'DEMO_LIVE_SCANS',
    'DEMO_LEADERBOARD',
    'DEMO_REPORTS_DAILY',
    'DEMO_REPORTS_TREND',
    'DEMO_STUDENT_ATTENDANCE',
    'DEMO_WEEKLY_MENU',
    'DEMO_MEAL_SCHEDULE',
    'DEMO_SMS_LOGS',
  ].forEach(symbol => assert(demo.includes(symbol), symbol));
});

test('menu and schedule screens use display-only demo fallback', () => {
  const menu = read('src/screens/MenuManagementScreen.tsx');
  const schedule = read('src/screens/ReservationScheduleScreen.tsx');
  assert(menu.includes('createDemoMenuState'));
  assert(menu.includes('DEMO_WEEKLY_MENU'));
  assert(menu.includes('SAMPLE MENU'));
  assert(menu.includes('Sample menu data is display-only'));
  assert(schedule.includes('createDemoSchedule'));
  assert(schedule.includes('DEMO_MEAL_SCHEDULE'));
  assert(schedule.includes('DEMO_SMS_LOGS'));
  assert(schedule.includes('SAMPLE SCHEDULE'));
  assert(schedule.includes('SAMPLE LOGS'));
  assert(schedule.includes('Sample schedule data is display-only'));
});

test('demo roster cannot call production reservation-device reset', () => {
  const students = read('src/screens/StudentManagementScreen.tsx');
  assert(students.includes('isDemoStudents || String(studentId).startsWith'));
  assert(students.includes('Reservation device reset is disabled for sample student records.'));
});

test('analytics and report charts guard invalid numeric values', () => {
  const waste = read('src/screens/WasteAnalyticsScreen.tsx');
  const reports = read('src/screens/AttendanceReportsScreen.tsx');
  assert(waste.includes('Number.isFinite'));
  assert(waste.includes('safePct'));
  assert(reports.includes('Number.isFinite'));
  assert(reports.includes('Math.min(120'));
});

console.log('============================================================');
console.log(`FEATURE RECOVERY STATIC SUMMARY: ${passed}/6 PASS`);
console.log('============================================================');
