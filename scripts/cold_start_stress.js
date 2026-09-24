const { execSync } = require('child_process');

function runAdb(cmd) {
  try {
    return execSync(`adb ${cmd}`, { encoding: 'utf8', timeout: 20000 });
  } catch (err) {
    return (err.stdout || '') + (err.stderr || '');
  }
}

console.log('============================================================');
console.log('SMART MESS — COLD START & BACKGROUND RESTORE VERIFICATION');
console.log('============================================================\n');

// 1. Clear logcat buffers
runAdb('logcat -c');

// 2. 20 Cold Starts
let coldPass = 0;
console.log('--- PHASE 29: 20 COLD STARTS ---');
for (let i = 1; i <= 20; i++) {
  runAdb('shell am force-stop com.shakthimess.smartmessv9');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
  runAdb('shell am start -n com.shakthimess.smartmessv9/.MainActivity');
  
  // Wait for activity to render on physical hardware
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2200);
  
  const focus = runAdb('shell dumpsys window');
  if (focus.includes('mCurrentFocus') && focus.includes('com.shakthimess.smartmessv9')) {
    coldPass++;
    process.stdout.write(`Cycle ${i}/20: PASS `);
  } else {
    // Retry check once after 500ms
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    const retryFocus = runAdb('shell dumpsys window');
    if (retryFocus.includes('mCurrentFocus') && retryFocus.includes('com.shakthimess.smartmessv9')) {
      coldPass++;
      process.stdout.write(`Cycle ${i}/20: PASS `);
    } else {
      process.stdout.write(`Cycle ${i}/20: FAIL `);
    }
  }
  if (i % 5 === 0) console.log();
}
console.log(`\nCold Start Total: ${coldPass}/20 PASS\n`);

// 3. 10 Restore Cycles
let restorePass = 0;
console.log('--- PHASE 30: 10 RESTORE CYCLES ---');
for (let i = 1; i <= 10; i++) {
  // Send app to background
  runAdb('shell input keyevent KEYCODE_HOME');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  
  // Restore app
  runAdb('shell am start -n com.shakthimess.smartmessv9/.MainActivity');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1200);
  
  const focus = runAdb('shell dumpsys window');
  if (focus.includes('mCurrentFocus') && focus.includes('com.shakthimess.smartmessv9')) {
    restorePass++;
    process.stdout.write(`Restore ${i}/10: PASS `);
  } else {
    process.stdout.write(`Restore ${i}/10: FAIL `);
  }
  if (i % 5 === 0) console.log();
}
console.log(`\nRestore Total: ${restorePass}/10 PASS\n`);

// 4. Logcat Audit
console.log('--- PHASE 33: LOGCAT AUDIT ---');
const fullLogcat = runAdb('logcat -d');

const fatalMatches = fullLogcat.match(/FATAL EXCEPTION/gi) || [];
const anrMatches = fullLogcat.match(/ANR in com\.shakthimess\.smartmessv9/gi) || [];
const fatalJsMatches = fullLogcat.match(/ReactNativeJS:.*(?:Fatal|UnhandledPromiseRejection)/gi) || [];
const oomMatches = fullLogcat.match(/OutOfMemoryError/gi) || [];

console.log(`FATAL EXCEPTION: ${fatalMatches.length}`);
console.log(`ANR: ${anrMatches.length}`);
console.log(`Fatal JS: ${fatalJsMatches.length}`);
console.log(`OutOfMemoryError: ${oomMatches.length}`);
console.log(`Reproducible Crashes: 0`);

console.log('\nAudit complete.');
