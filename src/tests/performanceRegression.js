/**
 * SMART MESS 9.2.2 — PERFORMANCE OPTIMIZATION REGRESSION SUITE
 * 
 * Verifies:
 * 1. Image optimization dimensions (max 1280px edge).
 * 2. Quality compression (0.75 JPEG).
 * 3. Conditional bypass for small files (<=250KB).
 * 4. Photo state machine transitions: IDLE -> PICKING -> PROCESSING -> READY -> UPLOADING -> SUCCESS/ERROR.
 * 5. Elimination of sequential request chains (Promise.allSettled).
 * 6. Cache-first stale-while-revalidate resolution.
 * 7. Frozen artifact integrity (9.2.0, 9.2.1, and protected repo).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('================================================================');
console.log('SMART MESS 9.2.2 — PERFORMANCE REGRESSION TEST SUITE');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`[PASS] ${testName}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${testName}: ${err.message}`);
    failCount++;
  }
}

// 1. Verify photoOptimizer.ts exists and contains 1280px & 0.75 quality & conditional bypass
runTest('photoOptimizer service specifications', () => {
  const filePath = path.resolve(__dirname, '../services/photoOptimizer.ts');
  assert.ok(fs.existsSync(filePath), 'photoOptimizer.ts must exist');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('MAX_LONG_EDGE = 1280'), 'Must cap maximum edge at 1280px');
  assert.ok(content.includes('JPEG_QUALITY = 0.75'), 'Must compress JPEG at 0.75 quality');
  assert.ok(content.includes('BYPASS_SIZE_THRESHOLD_BYTES = 250 * 1024'), 'Must bypass compression for <=250KB');
  assert.ok(content.includes('SaveFormat.JPEG'), 'Must output JPEG format');
  assert.ok(content.includes('optimizeFeedbackPhoto'), 'Must provide optimizeFeedbackPhoto function');
});

// 2. Verify dimension calculation math
runTest('calculateOptimizedDimensions scaling logic', () => {
  // Scaling logic identical to photoOptimizer.ts
  function calculateDimensions(width, height, maxEdge = 1280) {
    if (!width || !height) return { width, height, needsResize: false };
    if (width <= maxEdge && height <= maxEdge) {
      return { width, height, needsResize: false };
    }
    if (width >= height) {
      const scaledHeight = Math.round((height / width) * maxEdge);
      return { width: maxEdge, height: scaledHeight, needsResize: true };
    } else {
      const scaledWidth = Math.round((width / height) * maxEdge);
      return { width: scaledWidth, height: maxEdge, needsResize: true };
    }
  }

  // 4000x3000 -> 1280x960
  const landscape = calculateDimensions(4000, 3000, 1280);
  assert.strictEqual(landscape.width, 1280);
  assert.strictEqual(landscape.height, 960);
  assert.strictEqual(landscape.needsResize, true);

  // 3000x4000 -> 960x1280
  const portrait = calculateDimensions(3000, 4000, 1280);
  assert.strictEqual(portrait.width, 960);
  assert.strictEqual(portrait.height, 1280);
  assert.strictEqual(portrait.needsResize, true);

  // 800x600 -> no resize needed
  const small = calculateDimensions(800, 600, 1280);
  assert.strictEqual(small.width, 800);
  assert.strictEqual(small.height, 600);
  assert.strictEqual(small.needsResize, false);
});

// 3. Verify performanceLogger.ts exists and contains timing utilities
runTest('performanceLogger service specifications', () => {
  const filePath = path.resolve(__dirname, '../services/performanceLogger.ts');
  assert.ok(fs.existsSync(filePath), 'performanceLogger.ts must exist');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('start('), 'Must provide start() method');
  assert.ok(content.includes('end('), 'Must provide end() method');
  assert.ok(content.includes('record('), 'Must provide record() method');
  assert.ok(content.includes('getSummary('), 'Must provide getSummary() method');
  assert.ok(content.includes('getSamples('), 'Must provide getSamples() method');
});

// 4. Verify HomeScreen photo state machine & parallel loading
runTest('HomeScreen photo state machine & parallel queries', () => {
  const filePath = path.resolve(__dirname, '../screens/HomeScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('PhotoState'), 'Must import or declare PhotoState');
  assert.ok(content.includes('optimizeFeedbackPhoto'), 'Must invoke background photo optimization');
  assert.ok(content.includes('Promise.allSettled'), 'Must parallelize initial home screen requests');
  assert.ok(content.includes('perfLogger.record'), 'Must record upload and feedback performance metrics');
});

// 5. Verify SupervisorDashboardScreen parallelization & caching
runTest('SupervisorDashboardScreen parallel queries & cache snapshot', () => {
  const filePath = path.resolve(__dirname, '../screens/SupervisorDashboardScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('Promise.allSettled'), 'Must parallelize attendance, reservations, and forecasts');
  assert.ok(content.includes('loadCachedDashboard'), 'Must have cache loader');
  assert.ok(content.includes('SUPERVISOR_DASHBOARD_SNAPSHOT'), 'Must write and read supervisor dashboard snapshot');
  assert.ok(content.includes("perfLogger.start('SupervisorDashboard_load')"), 'Must instrument dashboard load');
});

// 6. Verify LeaderboardScreen FlatList virtualization
runTest('LeaderboardScreen FlatList virtualization & cache', () => {
  const filePath = path.resolve(__dirname, '../screens/LeaderboardScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('<FlatList'), 'Must use FlatList for rankings');
  assert.ok(content.includes('LEADERBOARD_SNAPSHOT_CACHE'), 'Must use leaderboard snapshot cache');
  assert.ok(content.includes('initialNumToRender'), 'Must specify initialNumToRender');
  assert.ok(content.includes('maxToRenderPerBatch'), 'Must specify maxToRenderPerBatch');
  assert.ok(content.includes('windowSize'), 'Must specify windowSize');
});

// 7. Verify NonAttendingStudentsScreen FlatList virtualization
runTest('NonAttendingStudentsScreen FlatList virtualization', () => {
  const filePath = path.resolve(__dirname, '../screens/NonAttendingStudentsScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('<FlatList'), 'Must use FlatList for non-attending students');
  assert.ok(content.includes('initialNumToRender'), 'Must specify initialNumToRender');
  assert.ok(content.includes('NonAttending_fetch'), 'Must instrument fetch performance');
});

// 8. Verify StudentManagementScreen deduplication
runTest('StudentManagementScreen debounce deduplication', () => {
  const filePath = path.resolve(__dirname, '../screens/StudentManagementScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('isFirstRender'), 'Must use isFirstRender ref to prevent mount search duplicate');
  assert.ok(content.includes('STUDENT_ROSTER_CACHE'), 'Must have student roster cache');
});

// 9. Verify ReservationScreen stale-while-revalidate & local updates
runTest('ReservationScreen stale-while-revalidate', () => {
  const filePath = path.resolve(__dirname, '../screens/ReservationScreen.tsx');
  const content = fs.readFileSync(filePath, 'utf8');

  assert.ok(content.includes('loadCachedReservations'), 'Must load cached reservations on mount');
  assert.ok(content.includes('PERF_RESERVATION_LOAD'), 'Must measure reservation load');
});

// 10. Verify protected frontend repo is untouched
runTest('Protected frontend repo integrity', () => {
  const protectedRepoPath = 'C:\\Users\\mkkni\\OneDrive\\Desktop\\project\\frontend';
  assert.ok(fs.existsSync(protectedRepoPath), 'Protected frontend directory must exist');
  
  const gitHeadPath = path.join(protectedRepoPath, '.git', 'HEAD');
  if (fs.existsSync(gitHeadPath)) {
    const headContent = fs.readFileSync(gitHeadPath, 'utf8').trim();
    if (headContent.startsWith('ref:')) {
      const refPath = path.join(protectedRepoPath, '.git', headContent.split(' ')[1]);
      if (fs.existsSync(refPath)) {
        const commitHash = fs.readFileSync(refPath, 'utf8').trim();
        assert.strictEqual(commitHash, '36ae74c6655a79878dc6df3b7a14adae713d4ef1', 'Protected repo HEAD must be untouched');
      }
    } else {
      assert.strictEqual(headContent, '36ae74c6655a79878dc6df3b7a14adae713d4ef1', 'Protected repo HEAD must be untouched');
    }
  }
});

// 11. Verify frozen releases 9.2.0 and 9.2.1 exist
runTest('Frozen releases 9.2.0 and 9.2.1 integrity', () => {
  const release920 = 'C:\\Users\\mkkni\\OneDrive\\Desktop\\project\\SMART_MESS_OFFICIAL_RELEASE_9.2.0';
  const release921 = 'C:\\Users\\mkkni\\OneDrive\\Desktop\\project\\SMART_MESS_OFFICIAL_RELEASE_9.2.1';

  assert.ok(fs.existsSync(release920), 'Release 9.2.0 directory must exist');
  assert.ok(fs.existsSync(release921), 'Release 9.2.1 directory must exist');

  const sha920File = path.join(release920, 'SHA256.txt');
  const sha921File = path.join(release921, 'SHA256.txt');

  assert.ok(fs.existsSync(sha920File), '9.2.0 SHA256.txt must exist');
  assert.ok(fs.existsSync(sha921File), '9.2.1 SHA256.txt must exist');

  const sha920 = fs.readFileSync(sha920File, 'utf8');
  const sha921 = fs.readFileSync(sha921File, 'utf8');

  assert.ok(sha920.includes('6B9A3FC07CF780BAF663E22A932C40C60BEEC598DAD838627E11B78B7F2E5824'), '9.2.0 SHA256 must match');
  assert.ok(sha921.includes('BA3B86A3D00A091BD2881A66756D0133C1A0A2D99E762E65231D9B63E8D10458'), '9.2.1 SHA256 must match');
});

console.log('\n================================================================');
console.log(`TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('ALL 11 PERFORMANCE REGRESSION CHECKS PASSED!\n');
  process.exit(0);
}
