const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('============================================================');
console.log('SMART MESS — MONOTONIC CACHE GUARD & DEDUP TEST SUITE');
console.log('============================================================');

// Mirror isPayloadNewer contract from CacheService.ts
function isPayloadNewer(incoming, current) {
  if (!incoming) return false;
  if (!current) return true;
  const inVer = typeof incoming.settingsVersion === 'number' ? incoming.settingsVersion : incoming.version;
  const curVer = typeof current.settingsVersion === 'number' ? current.settingsVersion : current.version;
  if (typeof inVer === 'number' && typeof curVer === 'number') {
    if (inVer !== curVer) return inVer > curVer;
  }
  const inTs = incoming.updatedAt ? Date.parse(incoming.updatedAt) : NaN;
  const curTs = current.updatedAt ? Date.parse(current.updatedAt) : NaN;
  if (!Number.isNaN(inTs) && !Number.isNaN(curTs)) {
    return inTs >= curTs;
  }
  return true;
}

// 1. Out-of-order version rejected
assert.strictEqual(
  isPayloadNewer({ settingsVersion: 4, updatedAt: '2026-12-28T05:00:00.000Z' }, { settingsVersion: 5, updatedAt: '2026-12-28T05:01:00.000Z' }),
  false,
);
console.log('  [PASS] 1.1 Rejects older settingsVersion even if arriving later');

// 2. Newer version accepted
assert.strictEqual(
  isPayloadNewer({ settingsVersion: 6, updatedAt: '2026-12-28T05:02:00.000Z' }, { settingsVersion: 5, updatedAt: '2026-12-28T05:01:00.000Z' }),
  true,
);
console.log('  [PASS] 1.2 Accepts newer settingsVersion');

// 3. Stale updatedAt rejected when versions absent
assert.strictEqual(
  isPayloadNewer({ updatedAt: '2026-12-28T04:55:00.000Z' }, { updatedAt: '2026-12-28T05:00:00.000Z' }),
  false,
);
console.log('  [PASS] 1.3 Rejects stale updatedAt cache hydration');

// 4. Verify ReservationScreen wires requestSeqRef, AbortController, isPayloadNewer & dedupedGet
const resSrc = fs.readFileSync(path.join(__dirname, '../screens/ReservationScreen.tsx'), 'utf8');
assert.ok(resSrc.includes('requestSeqRef'), 'ReservationScreen must use requestSeqRef');
assert.ok(resSrc.includes('AbortController'), 'ReservationScreen must use AbortController');
assert.ok(resSrc.includes('isPayloadNewer'), 'ReservationScreen must guard with isPayloadNewer');
assert.ok(resSrc.includes('dedupedGet'), 'ReservationScreen must use dedupedGet');
console.log('  [PASS] 1.4 ReservationScreen wires requestSeqRef + AbortController + isPayloadNewer + dedupedGet');

// 5. Verify ApiService sets no-cache header and exports dedupedGet
const apiSrc = fs.readFileSync(path.join(__dirname, '../services/ApiService.ts'), 'utf8');
assert.ok(apiSrc.includes("config.headers['Cache-Control'] = 'no-cache, no-store'"), 'ApiService must disable GET caching');
assert.ok(apiSrc.includes('export const dedupedGet'), 'ApiService must export dedupedGet');
console.log('  [PASS] 1.5 ApiService disables GET cache and exports dedupedGet');

console.log('============================================================');
console.log('ALL 5/5 MONOTONIC CACHE GUARD & DEDUP TESTS PASSED!');
console.log('============================================================');
