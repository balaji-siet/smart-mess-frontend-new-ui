/**
 * SMART MESS - Mock API Snacks Support Regression Test Suite
 * 
 * Verifies that mock/demo mode (frontend/src/context/mockApi.ts) achieves
 * 100% functional parity with the backend for Snacks reservations, counts,
 * windows, cancellation, forecasts, feedback, settings, and cutoff notifications.
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 1. Setup in-memory mock environment before requiring mockApi
process.env.EXPO_PUBLIC_LOCAL_PREVIEW = 'true';

const mockStorageData = {};
const mockAsyncStorage = {
  getItem: async (key) => (key in mockStorageData ? mockStorageData[key] : null),
  setItem: async (key, val) => { mockStorageData[key] = String(val); },
  removeItem: async (key) => { delete mockStorageData[key]; },
  clear: async () => { Object.keys(mockStorageData).forEach(k => delete mockStorageData[k]); }
};

// Intercept module cache
require.cache[require.resolve('@react-native-async-storage/async-storage')] = {
  id: '@react-native-async-storage/async-storage',
  filename: '@react-native-async-storage/async-storage',
  loaded: true,
  exports: {
    __esModule: true,
    default: mockAsyncStorage,
    ...mockAsyncStorage
  }
};

const sucrase = require('sucrase');
const mockApiPath = path.join(__dirname, '../context/mockApi.ts');
function requireTs(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const compiledCode = sucrase.transform(code, { transforms: ['typescript', 'imports'] }).code;
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id.includes('validationUtils')) {
      return requireTs(path.join(__dirname, '../utils/validationUtils.ts'));
    }
    if (id.includes('phoneUtils')) {
      return requireTs(path.join(__dirname, '../utils/phoneUtils.ts'));
    }
    return require(id);
  };
  const fn = new Function('module', 'exports', 'require', compiledCode);
  fn(mod, mod.exports, customRequire);
  return mod.exports;
}

// Set current authenticated user in mock storage
const testStudent = {
  id: 2,
  name: 'Alice Smith',
  roll_number: 'RA1001',
  department: 'CSE',
  email: 'alice@college.edu',
  role: 'student'
};

let passedCount = 0;
let failedCount = 0;

function reportPass(msg) {
  console.log(`  [PASS] ${msg}`);
  passedCount++;
}

function reportFail(msg, err) {
  console.error(`  [FAIL] ${msg}`);
  if (err) console.error(err);
  failedCount++;
}

async function runTests() {
  console.log('============================================================');
  console.log('SMART MESS — MOCK API SNACKS SUPPORT REGRESSION SUITE');
  console.log('============================================================\n');

  try {
    const axios = require('axios');
    requireTs(mockApiPath);

    await mockAsyncStorage.setItem('auth_user', JSON.stringify(testStudent));

    const todayStr = new Date().toISOString().split('T')[0];

    // -------------------------------------------------------------------------
    // Test 1: Seed Initial Demo Data includes Snacks
    // -------------------------------------------------------------------------
    {
      const resCounts = await axios.get('/api/reservations/counts');
      assert.strictEqual(resCounts.status, 200);
      assert(typeof resCounts.data.snacks === 'number', 'Counts should have snacks');
      assert(typeof resCounts.data.snacks_count === 'number', 'Counts should have snacks_count');
      assert.strictEqual(resCounts.data.snacks, 1, 'Initial seed should have 1 snacks reservation');
      assert.strictEqual(
        resCounts.data.total,
        resCounts.data.breakfast + resCounts.data.lunch + resCounts.data.snacks + resCounts.data.dinner,
        'Total must equal 4-meal sum'
      );
      reportPass('1. Initial mock seed contains confirmed Snacks reservation and 4-meal total calculation');
    }

    // -------------------------------------------------------------------------
    // Test 2: Default Menu includes Snacks
    // -------------------------------------------------------------------------
    {
      const resMenu = await axios.get(`/api/menu?date=${todayStr}`);
      assert.strictEqual(resMenu.status, 200);
      assert(Array.isArray(resMenu.data), 'Menu data must be an array');
      const snacksMenu = resMenu.data.find(m => m.meal_type === 'snacks');
      assert(snacksMenu, 'Menu must contain snacks item');
      assert(snacksMenu.menu_description.includes('Samosa') || snacksMenu.menu_description.includes('Tea'), 'Menu description contains snacks items');
      reportPass('2. Initial mock menu contains Snacks meal entry');
    }

    // -------------------------------------------------------------------------
    // Test 3: GET /reservations/today returns Snacks reservation & window status
    // -------------------------------------------------------------------------
    {
      const resToday = await axios.get(`/api/reservations/today?date=${todayStr}&bypass=true`);
      assert.strictEqual(resToday.status, 200);
      assert.strictEqual(resToday.data.reservations.snacks, true, 'Student 2 initial snacks reservation is true');
      assert.strictEqual(resToday.data.snacks, true, 'Root snacks boolean is true');
      assert.strictEqual(resToday.data.windows.snacks, true, 'Bypassed snacks window is open');
      assert.strictEqual(resToday.data.windowDetails.snacks.open_time, '13:00', 'Snacks open time is 13:00');
      assert.strictEqual(resToday.data.windowDetails.snacks.close_time, '15:00', 'Snacks close time is 15:00');

      // Backward compatibility: array iteration
      assert(Array.isArray(resToday.data), 'Response is array-compatible');
      const arrSnacks = resToday.data.find(r => r.meal_type === 'snacks');
      assert(arrSnacks, 'Array items contain snacks record');
      reportPass('3. GET /reservations/today returns Snacks in reservations object, windows, and array items');
    }

    // -------------------------------------------------------------------------
    // Test 4: POST /reservations updates Snacks reservation
    // -------------------------------------------------------------------------
    {
      // Reserve Breakfast and Snacks, unreserve Lunch and Dinner
      const saveRes = await axios.post('/api/reservations', {
        date: todayStr,
        breakfast: true,
        lunch: false,
        snacks: true,
        dinner: false
      });
      assert.strictEqual(saveRes.status, 200);
      assert.strictEqual(saveRes.data.reservation.snacks, true);

      // Verify query returns updated snacks
      const resAfterSave = await axios.get(`/api/reservations/today?date=${todayStr}&bypass=true`);
      assert.strictEqual(resAfterSave.data.reservations.breakfast, true);
      assert.strictEqual(resAfterSave.data.reservations.lunch, false);
      assert.strictEqual(resAfterSave.data.reservations.snacks, true);
      assert.strictEqual(resAfterSave.data.reservations.dinner, false);

      reportPass('4. POST /reservations saves boolean payload with Snacks correctly');
    }

    // -------------------------------------------------------------------------
    // Test 5: POST /cancel-reservation cancels Snacks specifically
    // -------------------------------------------------------------------------
    {
      const cancelRes = await axios.post('/api/cancel-reservation', {
        date: todayStr,
        meal_type: 'snacks'
      });
      assert.strictEqual(cancelRes.status, 200);

      // Verify counts and today reflect cancelled snacks
      const resAfterCancel = await axios.get(`/api/reservations/today?date=${todayStr}&bypass=true`);
      assert.strictEqual(resAfterCancel.data.reservations.snacks, false, 'Snacks should now be cancelled');
      assert.strictEqual(resAfterCancel.data.reservations.breakfast, true, 'Breakfast should remain confirmed');

      const countAfterCancel = await axios.get('/api/reservations/counts');
      assert.strictEqual(countAfterCancel.data.snacks, 0, 'Snacks count should now be 0');
      reportPass('5. POST /cancel-reservation cancels Snacks while preserving Breakfast');
    }

    // -------------------------------------------------------------------------
    // Test 6: GET /dashboard and /attendance/today include Snacks
    // -------------------------------------------------------------------------
    {
      const dashRes = await axios.get('/api/dashboard');
      assert.strictEqual(dashRes.status, 200);
      assert(dashRes.data.snacksReservations !== undefined, 'Dashboard must have snacksReservations');
      assert(dashRes.data.snacks_count !== undefined, 'Dashboard must have snacks_count');

      const attRes = await axios.get('/api/attendance/today');
      assert.strictEqual(attRes.status, 200);
      assert(attRes.data.snacks_count !== undefined, 'Attendance must have snacks_count');
      assert(attRes.data.total_reserved !== undefined, 'Attendance must have total_reserved');
      reportPass('6. GET /dashboard and /attendance/today include Snacks counts and reservation metrics');
    }

    // -------------------------------------------------------------------------
    // Test 7: GET /forecasts includes Snacks
    // -------------------------------------------------------------------------
    {
      const forecastRes = await axios.get('/api/forecasts');
      assert.strictEqual(forecastRes.status, 200);
      assert(Array.isArray(forecastRes.data), 'Forecasts must be an array');
      const snacksForecast = forecastRes.data.find(f => f.meal_type === 'snacks');
      assert(snacksForecast, 'Forecasts must include snacks');
      assert.strictEqual(snacksForecast.predicted_count, 65, 'Snacks forecast count matches expected 65');
      reportPass('7. GET /forecasts returns Snacks prediction item');
    }

    // -------------------------------------------------------------------------
    // Test 8: POST /debug/trigger-notification handles Snacks SMS cutoff
    // -------------------------------------------------------------------------
    {
      // First re-reserve snacks so count is 1
      await axios.post('/api/reservations', {
        date: todayStr,
        breakfast: true,
        lunch: true,
        snacks: true,
        dinner: true
      });

      const notifyRes = await axios.post('/api/debug/trigger-notification', {
        mealType: 'snacks',
        date: todayStr,
        time: '15:00',
        phoneNumber: '9876543210'
      });
      assert.strictEqual(notifyRes.status, 200);
      assert.strictEqual(notifyRes.data.success, true);
      assert.strictEqual(notifyRes.data.count, 1, 'Cutoff notification reports 1 confirmed snacks');
      assert.strictEqual(notifyRes.data.sms.recipient, '9876543210');
      assert(notifyRes.data.log.includes('SNACKS'), 'Log includes SNACKS meal label');
      reportPass('8. POST /debug/trigger-notification supports Snacks cutoff SMS with count and receipt');
    }

    // -------------------------------------------------------------------------
    // Test 9: GET & POST /meal-settings supports Snacks schedule
    // -------------------------------------------------------------------------
    {
      const settingsRes = await axios.get(`/api/meal-settings/${todayStr}`);
      assert.strictEqual(settingsRes.status, 200);
      assert(settingsRes.data.settings.snacks, 'Settings must contain snacks');
      assert.strictEqual(settingsRes.data.settings.snacks.open_time, '13:00');
      assert.strictEqual(settingsRes.data.settings.snacks.close_time, '15:00');

      // Update settings
      const updateRes = await axios.post('/api/meal-settings', {
        snacks: { open_time: '13:15', close_time: '15:30', enabled: true }
      });
      assert.strictEqual(updateRes.status, 200);
      assert.strictEqual(updateRes.data.settings.snacks.open_time, '13:15');
      reportPass('9. GET and POST /meal-settings manage Snacks schedule timings');
    }

    // -------------------------------------------------------------------------
    // Test 10: Ratings/Feedback supports Snacks
    // -------------------------------------------------------------------------
    {
      const fbRes = await axios.post('/api/feedback', {
        rating: 5,
        comments: 'Crispy hot samosas and fragrant masala chai for snacks!',
        meal_type: 'snacks'
      });
      assert.strictEqual(fbRes.status, 201);

      const allFb = await axios.get('/api/feedback');
      const snacksFb = allFb.data.find(f => f.meal_type === 'snacks');
      assert(snacksFb, 'Submitted snacks feedback is persisted');
      reportPass('10. POST /feedback captures meal_type=snacks and persists successfully');
    }

    // -------------------------------------------------------------------------
    // Test 11: Export CSV includes Snacks
    // -------------------------------------------------------------------------
    {
      const csvRes = await axios.get('/api/nfc/reports/export');
      assert.strictEqual(csvRes.status, 200);
      assert(typeof csvRes.data === 'string', 'Export must return CSV string');
      assert(csvRes.data.includes('snacks'), 'CSV export must include snacks records');
      reportPass('11. GET /nfc/reports/export includes Snacks row in attendance export');
    }

    // -------------------------------------------------------------------------
    // Test 12: All 4 meals behave consistently together
    // -------------------------------------------------------------------------
    {
      const countsFinal = await axios.get('/api/reservations/counts');
      const d = countsFinal.data;
      assert.strictEqual(d.total, d.breakfast + d.lunch + d.snacks + d.dinner);
      assert.strictEqual(d.breakfast, d.breakfast_count);
      assert.strictEqual(d.lunch, d.lunch_count);
      assert.strictEqual(d.snacks, d.snacks_count);
      assert.strictEqual(d.dinner, d.dinner_count);
      reportPass('12. Four-meal parity check confirmed across all counts and aliases');
    }

  } catch (err) {
    reportFail('Unexpected error during test execution', err);
  }

  console.log('\n------------------------------------------------------------');
  console.log(`MOCK API SNACKS SUITE RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log('------------------------------------------------------------\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTests();
