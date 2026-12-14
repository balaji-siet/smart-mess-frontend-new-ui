/**
 * SMART MESS - Complaint Resolution Frontend & Mock API Test Suite
 * 
 * Verifies:
 * 1. Feedback response validation, status parsing, and backwards compatibility.
 * 2. Status normalization ('pending', 'RESOLVED', undefined -> 'PENDING').
 * 3. Photo URL resolution and backend origin binding.
 * 4. Supervisor count aggregation and filter partitioning.
 * 5. Student complaint history isolation and data mapping.
 * 6. Mock API parity for GET /feedback/counts, GET /feedback/my, and PATCH /feedback/:id/status.
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

console.log('============================================================');
console.log('SMART MESS — COMPLAINT RESOLUTION FRONTEND & MOCK TEST SUITE');
console.log('============================================================\n');

// 1. Setup in-memory mock environment before requiring mockApi
process.env.EXPO_PUBLIC_LOCAL_PREVIEW = 'true';

const mockStorageData = {};
const mockAsyncStorage = {
  getItem: async (key) => (key in mockStorageData ? mockStorageData[key] : null),
  setItem: async (key, val) => { mockStorageData[key] = String(val); },
  removeItem: async (key) => { delete mockStorageData[key]; },
  clear: async () => { Object.keys(mockStorageData).forEach(k => delete mockStorageData[k]); }
};

// Intercept module cache for AsyncStorage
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
    if (id.includes('dateUtils')) {
      return requireTs(path.join(__dirname, '../utils/dateUtils.ts'));
    }
    if (id.includes('countUtils')) {
      return requireTs(path.join(__dirname, '../utils/countUtils.ts'));
    }
    return require(id);
  };
  const fn = new Function('module', 'exports', 'require', compiledCode);
  fn(mod, mod.exports, customRequire);
  return mod.exports;
}

const countUtilsPath = path.join(__dirname, '../utils/countUtils.ts');
const {
  validateFeedbackResponse,
  resolvePhotoUrl
} = requireTs(countUtilsPath);

const mockApiPath = path.join(__dirname, '../context/mockApi.ts');
const axios = require('axios');

const testStudent = {
  id: 2,
  name: 'Alice Smith',
  roll_number: 'RA1001',
  department: 'CSE',
  email: 'alice@college.edu',
  role: 'student'
};

let passed = 0;
let total = 0;

function it(name, fn) {
  total++;
  return (async () => {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}:`, err.message);
      throw err;
    }
  })();
}

async function runAllTests() {
  // -------------------------------------------------------------------------
  // SUITE 1: validateFeedbackResponse & Status Parsing
  // -------------------------------------------------------------------------
  console.log('--- 1. Feedback Response Validation & Status Mapping ---');

  await it('1.1: Parses items with explicit statuses (PENDING, IN_PROGRESS, RESOLVED, REJECTED)', () => {
    const rawData = [
      { id: '1', rating: 4, comments: 'Good breakfast', status: 'PENDING' },
      { id: '2', rating: 2, comments: 'Cold soup', status: 'IN_PROGRESS' },
      { id: '3', rating: 5, comments: 'Fixed promptly', status: 'RESOLVED', resolution_remark: 'Added heater' },
      { id: '4', rating: 1, comments: 'Duplicate review', status: 'REJECTED', resolution_remark: 'Spam' }
    ];

    const res = validateFeedbackResponse(rawData);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.items.length, 4);
    assert.strictEqual(res.items[0].status, 'PENDING');
    assert.strictEqual(res.items[1].status, 'IN_PROGRESS');
    assert.strictEqual(res.items[2].status, 'RESOLVED');
    assert.strictEqual(res.items[3].status, 'REJECTED');
    assert.strictEqual(res.items[2].resolution_remark, 'Added heater');
    assert.strictEqual(res.items[3].resolution_remark, 'Spam');
  });

  await it('1.2: Defaults missing or undefined status to PENDING for backwards compatibility', () => {
    const legacyData = [
      { id: '10', rating: 3, comments: 'Legacy item without status field' },
      { id: '11', rating: 4, comments: 'Null status item', status: null },
      { id: '12', rating: 5, comments: 'Empty string status item', status: '' }
    ];

    const res = validateFeedbackResponse(legacyData);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.items.length, 3);
    assert.strictEqual(res.items[0].status, 'PENDING');
    assert.strictEqual(res.items[1].status, 'PENDING');
    assert.strictEqual(res.items[2].status, 'PENDING');
  });

  await it('1.3: Normalizes lowercase and whitespace in status string', () => {
    const mixedCase = [
      { id: '20', rating: 4, comments: 'lowercase resolved', status: 'resolved' },
      { id: '21', rating: 2, comments: 'padded in_progress', status: '  in_progress  ' },
      { id: '22', rating: 1, comments: 'mixed case rejected', status: 'Rejected' }
    ];

    const res = validateFeedbackResponse(mixedCase);
    assert.strictEqual(res.items[0].status, 'RESOLVED');
    assert.strictEqual(res.items[1].status, 'IN_PROGRESS');
    assert.strictEqual(res.items[2].status, 'REJECTED');
  });

  await it('1.4: Falls back invalid status strings safely to PENDING', () => {
    const invalidStatuses = [
      { id: '30', rating: 3, status: 'UNKNOWN_STATUS' },
      { id: '31', rating: 3, status: 'COMPLETED' },
      { id: '32', rating: 3, status: 12345 }
    ];

    const res = validateFeedbackResponse(invalidStatuses);
    assert.strictEqual(res.items[0].status, 'PENDING');
    assert.strictEqual(res.items[1].status, 'PENDING');
    assert.strictEqual(res.items[2].status, 'PENDING');
  });

  await it('1.5: Preserves resolved_at, resolved_by, and status_history objects', () => {
    const richItem = [{
      id: '40',
      rating: 5,
      comments: 'Great snack',
      status: 'RESOLVED',
      resolution_remark: 'Served hot batch',
      resolved_at: '2026-11-04T12:00:00.000Z',
      resolved_by: { supervisor_id: 'SUP001', name: 'Chief Warden' },
      status_history: [
        { from_status: 'PENDING', to_status: 'RESOLVED', remark: 'Served hot batch' }
      ]
    }];

    const res = validateFeedbackResponse(richItem);
    assert.strictEqual(res.items[0].resolution_remark, 'Served hot batch');
    assert.strictEqual(res.items[0].resolved_at, '2026-11-04T12:00:00.000Z');
    assert.deepStrictEqual(res.items[0].resolved_by, { supervisor_id: 'SUP001', name: 'Chief Warden' });
    assert.strictEqual(res.items[0].status_history.length, 1);
  });

  // -------------------------------------------------------------------------
  // SUITE 2: Photo URL Resolution
  // -------------------------------------------------------------------------
  console.log('\n--- 2. Photo URL Resolution & Binding ---');

  await it('2.1: Resolves relative uploads to absolute backend URL without double slashes', () => {
    const resolved = resolvePhotoUrl('/uploads/feedback/sample.jpg', 'http://10.0.2.2:5000/api');
    assert.strictEqual(resolved, 'http://10.0.2.2:5000/uploads/feedback/sample.jpg');
  });

  await it('2.2: Preserves external CDN URLs unaltered', () => {
    const cdnUrl = 'https://res.cloudinary.com/smartmess/image/upload/v1/dish.jpg';
    const resolved = resolvePhotoUrl(cdnUrl, 'http://localhost:5000/api');
    assert.strictEqual(resolved, cdnUrl);
  });

  // -------------------------------------------------------------------------
  // SUITE 3: Mock API Parity for Complaint Management
  // -------------------------------------------------------------------------
  console.log('\n--- 3. Mock API Endpoints for Complaint Management ---');

  // Initialize mock API adapter and authenticated session
  requireTs(mockApiPath);
  await mockAsyncStorage.setItem('auth_user', JSON.stringify(testStudent));

  await it('3.1: GET /api/feedback/counts returns complete 5-metric tally', async () => {
    const res = await axios.get('/api/feedback/counts');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert(res.data.counts !== undefined);
    assert(typeof res.data.counts.TOTAL === 'number');
    assert(typeof res.data.counts.PENDING === 'number');
    assert(typeof res.data.counts.IN_PROGRESS === 'number');
    assert(typeof res.data.counts.RESOLVED === 'number');
    assert(typeof res.data.counts.REJECTED === 'number');
  });

  await it('3.2: POST /api/feedback creates complaint with PENDING status by default', async () => {
    const postRes = await axios.post('/api/feedback', {
      meal_type: 'snacks',
      rating: 2,
      comments: 'Samosas were oily and undercooked',
      photo: '/uploads/feedback/samosa.jpg'
    });

    assert.strictEqual(postRes.status, 201);
    assert.strictEqual(postRes.data.feedback.status, 'PENDING');
    assert.strictEqual(postRes.data.feedback.meal_type, 'snacks');
    assert.strictEqual(postRes.data.feedback.rating, 2);
  });

  await it('3.3: GET /api/feedback/my returns logged-in student complaints only', async () => {
    const res = await axios.get('/api/feedback/my');
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.data));
    assert(res.data.length > 0);
    // Student should only see their own records
    res.data.forEach(item => {
      assert(item.roll_number === testStudent.roll_number || item.student_id === testStudent.id);
    });
  });

  await it('3.4: PATCH /api/feedback/:id/status transitions PENDING to IN_PROGRESS', async () => {
    const feedbackListRes = await axios.get('/api/feedback');
    const pendingItem = feedbackListRes.data.find(f => f.status === 'PENDING');
    assert(pendingItem, 'Must have at least one PENDING complaint to test');

    const patchRes = await axios.patch(`/api/feedback/${pendingItem.id}/status`, {
      status: 'IN_PROGRESS',
      remark: 'Investigating mess batch'
    });

    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual(patchRes.data.complaint.status, 'IN_PROGRESS');
    assert.strictEqual(patchRes.data.complaint.resolution_remark, 'Investigating mess batch');
  });

  await it('3.5: PATCH /api/feedback/:id/status rejects RESOLVED status when remark is empty', async () => {
    const feedbackListRes = await axios.get('/api/feedback');
    const item = feedbackListRes.data[0];

    try {
      await axios.patch(`/api/feedback/${item.id}/status`, {
        status: 'RESOLVED',
        remark: '   ' // Empty whitespace
      });
      assert.fail('Should have rejected resolution without remark');
    } catch (err) {
      assert(err.response);
      assert.strictEqual(err.response.status, 400);
      assert(err.response.data.error.includes('Remark is mandatory'));
    }
  });

  await it('3.6: PATCH /api/feedback/:id/status rejects REJECTED status when remark is empty', async () => {
    const feedbackListRes = await axios.get('/api/feedback');
    const item = feedbackListRes.data[0];

    try {
      await axios.patch(`/api/feedback/${item.id}/status`, {
        status: 'REJECTED',
        remark: ''
      });
      assert.fail('Should have rejected rejection without explanation');
    } catch (err) {
      assert(err.response);
      assert.strictEqual(err.response.status, 400);
      assert(err.response.data.error.includes('Remark is mandatory'));
    }
  });

  await it('3.7: PATCH /api/feedback/:id/status successfully resolves with valid remark', async () => {
    const feedbackListRes = await axios.get('/api/feedback');
    const inProgressItem = feedbackListRes.data.find(f => f.status === 'IN_PROGRESS') || feedbackListRes.data[0];

    const patchRes = await axios.patch(`/api/feedback/${inProgressItem.id}/status`, {
      status: 'RESOLVED',
      remark: 'Inspected fryer temperature and prepared fresh batch for students.'
    });

    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual(patchRes.data.complaint.status, 'RESOLVED');
    assert.strictEqual(patchRes.data.complaint.resolution_remark, 'Inspected fryer temperature and prepared fresh batch for students.');
    assert(patchRes.data.complaint.resolved_at !== null);
    assert(patchRes.data.complaint.status_history.length > 0);
  });

  await it('3.8: GET /api/feedback/counts reflects status updates accurately', async () => {
    const countsRes = await axios.get('/api/feedback/counts');
    assert.strictEqual(countsRes.status, 200);
    const { counts } = countsRes.data;
    assert(counts.RESOLVED >= 1);
    assert.strictEqual(counts.TOTAL, counts.PENDING + counts.IN_PROGRESS + counts.RESOLVED + counts.REJECTED);
  });

  console.log('\n============================================================');
  console.log(`ALL ${passed}/${total} FRONTEND & MOCK COMPLAINT TESTS PASSED!`);
  console.log('============================================================\n');
}

runAllTests().catch(err => {
  console.error('\nTest suite failed:', err);
  process.exit(1);
});
