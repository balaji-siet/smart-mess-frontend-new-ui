const assert = require("assert");
const fs = require("fs");
const path = require("path");

// Ensure frontend/node_modules is in module resolution path
const frontendNodeModules = path.join(__dirname, "../../node_modules");
if (!module.paths.includes(frontendNodeModules)) {
  module.paths.unshift(frontendNodeModules);
}

const sucrase = require("sucrase");

console.log("============================================================");
console.log("SMART MESS — SUPERVISOR FEEDBACK & PHOTO REVIEW TEST SUITE");
console.log("============================================================");

// Compile and load actual production TypeScript helper exports
function requireTs(filePath) {
  const code = fs.readFileSync(filePath, "utf8");
  const compiled = sucrase.transform(code, { transforms: ["typescript", "imports"] }).code;
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id.endsWith("dateUtils") || id === "./dateUtils") {
      return requireTs(path.join(path.dirname(filePath), "dateUtils.ts"));
    }
    return require(id);
  };
  const fn = new Function("module", "exports", "require", compiled);
  fn(mod, mod.exports, customRequire);
  return mod.exports;
}

const countUtilsPath = path.join(__dirname, "../utils/countUtils.ts");
const {
  resolvePhotoUrl,
  validateFeedbackResponse,
  isLatestRequest
} = requireTs(countUtilsPath);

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

// --- SUITE 1: Photo URL Resolution ---
console.log("\n--- 1. Photo URL Resolution & Backend Origin Binding ---");

it("1.1: Already-absolute HTTPS URL is preserved without alteration", () => {
  const input = "https://res.cloudinary.com/smartmess/image/upload/sample.jpg";
  const resolved = resolvePhotoUrl(input, "https://bava-backend.onrender.com/api");
  assert.strictEqual(resolved, input);
});

it("1.2: Already-absolute HTTP URL is preserved without alteration", () => {
  const input = "http://10.0.2.2:5000/uploads/feedback/sample.png";
  const resolved = resolvePhotoUrl(input, "https://bava-backend.onrender.com/api");
  assert.strictEqual(resolved, input);
});

it("1.3: Base64 data URI is preserved without alteration", () => {
  const input = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...";
  const resolved = resolvePhotoUrl(input, "https://bava-backend.onrender.com/api");
  assert.strictEqual(resolved, input);
});

it("1.4: Relative URL starting with / is bound to backend origin", () => {
  const relative = "/uploads/feedback/1729000000000_abcdef123456.jpg";
  const resolved = resolvePhotoUrl(relative, "https://bava-backend.onrender.com/api");
  assert.strictEqual(resolved, "https://bava-backend.onrender.com/uploads/feedback/1729000000000_abcdef123456.jpg");
});

it("1.5: Relative URL without leading slash is resolved cleanly", () => {
  const relative = "uploads/feedback/sample.webp";
  const resolved = resolvePhotoUrl(relative, "https://bava-backend.onrender.com/api");
  assert.strictEqual(resolved, "https://bava-backend.onrender.com/uploads/feedback/sample.webp");
});

it("1.6: ApiUrl with trailing slash is normalized correctly", () => {
  const relative = "/uploads/feedback/sample.jpg";
  const resolved = resolvePhotoUrl(relative, "https://bava-backend.onrender.com/api/");
  assert.strictEqual(resolved, "https://bava-backend.onrender.com/uploads/feedback/sample.jpg");
});

it("1.7: Local development apiUrl resolves to local server origin", () => {
  const relative = "/uploads/feedback/sample.jpg";
  const resolved = resolvePhotoUrl(relative, "http://10.0.2.2:5000/api");
  assert.strictEqual(resolved, "http://10.0.2.2:5000/uploads/feedback/sample.jpg");
});

it("1.8: Missing, null, undefined, and empty string return null", () => {
  assert.strictEqual(resolvePhotoUrl(null, "https://bava-backend.onrender.com/api"), null);
  assert.strictEqual(resolvePhotoUrl(undefined, "https://bava-backend.onrender.com/api"), null);
  assert.strictEqual(resolvePhotoUrl("", "https://bava-backend.onrender.com/api"), null);
  assert.strictEqual(resolvePhotoUrl("   ", "https://bava-backend.onrender.com/api"), null);
});

// --- SUITE 2: Feedback Response Validation & Sanitization ---
console.log("\n--- 2. Feedback Response Validation & Sanitization ---");

it("2.1: Valid feedback array parses cleanly with all properties intact", () => {
  const rawData = [
    {
      id: "fb_001",
      rating: 4,
      comments: "Food was good, please reduce spice slightly in lunch",
      photo_url: "/uploads/feedback/lunch_001.jpg",
      meal_type: "lunch",
      created_at: "2026-10-24T12:30:00.000Z",
      name: "Bala Murugan",
      roll_number: "21CS042",
      hostel_block: "B",
      department: "CSE"
    }
  ];
  const result = validateFeedbackResponse(rawData);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.items.length, 1);
  assert.strictEqual(result.items[0].rating, 4);
  assert.strictEqual(result.items[0].name, "Bala Murugan");
  assert.strictEqual(result.items[0].roll_number, "21CS042");
  assert.strictEqual(result.items[0].meal_type, "lunch");
  assert.strictEqual(result.items[0].photo_url, "/uploads/feedback/lunch_001.jpg");
});

it("2.2: Empty feedback array returns isValid: true with empty items", () => {
  const result = validateFeedbackResponse([]);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.items.length, 0);
});

it("2.3: Null or undefined payload is rejected with error", () => {
  const resNull = validateFeedbackResponse(null);
  assert.strictEqual(resNull.isValid, false);
  assert.strictEqual(resNull.items.length, 0);
  assert.ok(resNull.error);

  const resUndef = validateFeedbackResponse(undefined);
  assert.strictEqual(resUndef.isValid, false);
  assert.strictEqual(resUndef.items.length, 0);
});

it("2.4: Non-array error object extracts backend error message", () => {
  const errObj = { error: "Forbidden: Only supervisors can access this endpoint." };
  const result = validateFeedbackResponse(errObj);
  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.error, "Forbidden: Only supervisors can access this endpoint.");
});

it("2.5: Missing student name falls back to Student and missing roll number to N/A", () => {
  const rawData = [
    {
      id: "fb_002",
      rating: 5,
      comments: "Excellent dinner",
      photo_url: "",
      meal_type: "dinner"
    }
  ];
  const result = validateFeedbackResponse(rawData);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.items[0].name, "Student");
  assert.strictEqual(result.items[0].roll_number, "N/A");
});

it("2.6: Rating is clamped safely between 1 and 5", () => {
  const rawData = [
    { id: "1", rating: 10, comments: "Super" },
    { id: "2", rating: -2, comments: "Terrible" },
    { id: "3", rating: "3", comments: "Average" }
  ];
  const result = validateFeedbackResponse(rawData);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.items[0].rating, 5);
  assert.strictEqual(result.items[1].rating, 1);
  assert.strictEqual(result.items[2].rating, 3);
});

// --- SUITE 3: Stale Response & Race Condition Protection ---
console.log("\n--- 3. Stale Response & Race Condition Protection ---");

it("3.1: Latest request ID matches active request ID", () => {
  assert.strictEqual(isLatestRequest(5, 5), true);
});

it("3.2: Stale/earlier request ID is dropped when newer request has fired", () => {
  assert.strictEqual(isLatestRequest(3, 5), false);
  assert.strictEqual(isLatestRequest(4, 5), false);
});

console.log("============================================================");
console.log(`ALL ${passed}/${total} SUPERVISOR FEEDBACK & PHOTO REVIEW TESTS PASSED!`);
console.log("============================================================");
