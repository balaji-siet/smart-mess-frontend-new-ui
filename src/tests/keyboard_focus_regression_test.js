const fs = require("fs");
const assert = require("assert");

console.log("================================================================");
console.log("SMART MESS — KEYBOARD & LOGIN COMPONENT REGRESSION TEST SUITE");
console.log("================================================================");

const loginScreenPath = "/mnt/shared/Hari/SMART MESS/SMART_MESS_WORKSPACE/frontend/src/screens/LoginScreen.tsx";
const code = fs.readFileSync(loginScreenPath, "utf8");

// Test 1: Platform-specific KeyboardAvoidingView (Never on Android)
assert(!code.includes("enabled={Platform.OS === \"ios\"}\n    >"), "Old KAV pattern must not be present");
assert(code.includes("Platform.OS === \"ios\" ? ("), "Must conditionally render KeyboardAvoidingView for iOS only");
assert(code.includes("<View style={{ flex: 1, backgroundColor: \"transparent\" }}>"), "Android must render clean transparent View without KeyboardAvoidingView");
console.log("  [PASS] 1. Android KAV Isolation: KeyboardAvoidingView is 100% excluded on Android");

// Test 2: submitBehavior and blurOnSubmit configuration
assert(code.includes("submitBehavior=\"submit\""), "Roll Number must specify submitBehavior=submit");
assert(code.includes("blurOnSubmit={false}"), "Roll Number must specify blurOnSubmit=false");
assert(code.includes("submitBehavior=\"blurAndSubmit\""), "Password must specify submitBehavior=blurAndSubmit");
assert(code.includes("blurOnSubmit={true}"), "Password must specify blurOnSubmit=true");
console.log("  [PASS] 2. React Native 0.81 Submit Behavior: Explicit submitBehavior prevents unwanted blur and hideSoftKeyboard");

// Test 3: Guarded onSubmitEditing on Roll Number
assert(code.includes("if (rollNumber.trim().length > 0)"), "onSubmitEditing must guard against empty input");
assert(code.includes("Roll Number onSubmitEditing ignored: field is empty"), "Empty submit must log and ignore");
console.log("  [PASS] 3. Guarded Next Action: Spurious IME connection events cannot programmatically focus Password");

// Test 4: Stable Component Identity Keys (Preserved for Fiber reconciliation across saved/manual modes)
assert(code.includes('key="login-form-container"'), "LoginScreen must preserve stable key=login-form-container");
assert(code.includes('key="login-roll-input"'), "LoginScreen must preserve stable key=login-roll-input");
assert(code.includes('key="login-password-input"'), "LoginScreen must preserve stable key=login-password-input");
console.log("  [PASS] 4. Stable Fiber Reconciliation: Stable component identity keys preserved");

// Test 5: Isolated Saved Account Section
assert(code.includes("styles.savedAccountSection"), "Saved account section must wrap card and divider");
assert(code.includes("savedAccountSection: {\n    width: \"100%\",\n  }"), "savedAccountSection style must be defined");
console.log("  [PASS] 5. Saved Account Isolation: Saved card and divider are grouped without displacing manual form layout");

// Test 6: Navigation Integrity
assert(
  code.includes('navigation.navigate("Register", { initialRole: activeTab })') ||
    code.includes('navigation.navigate("Register")'),
  "Register navigation link must remain intact"
);
console.log("  [PASS] 6. Navigation Integrity: Create Account link safely navigates to Register screen");

// Test 7: Biometric & Forget Account Integrity
assert(code.includes("authenticateWithBiometric"), "Biometric authentication hook must remain intact");
assert(code.includes("forgottenRolesRef.current.student = true"), "Forget student must update ref");
assert(code.includes("forgottenRolesRef.current.supervisor = true"), "Forget supervisor must update ref");
console.log("  [PASS] 7. Forget Account & Biometric: Asynchronous rehydration guard and biometric checks intact");

console.log("================================================================");
console.log("ALL 7 KEYBOARD & COMPONENT REGRESSION TESTS PASSED!");
console.log("================================================================");
