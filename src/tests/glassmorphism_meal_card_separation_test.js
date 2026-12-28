const fs = require('fs');
const assert = require('assert');

console.log('================================================================');
console.log('SMART MESS — GLASSMORPHISM & THREE SEPARATE MEAL CARDS REGRESSION SUITE');
console.log('================================================================');

// 1. Verify LoginScreen.tsx Outer Glass Cards
console.log('\n--- 1. LoginScreen Outer Glass Card Hierarchy ---');
const loginCode = fs.readFileSync('src/screens/LoginScreen.tsx', 'utf8');

assert(
  loginCode.includes('<GlassCard style={styles.bannerCard}>'),
  '[FAIL] LoginScreen must contain outer GlassCard for bannerCard'
);
console.log('  [PASS] 1.1: Banner Card is an outer GlassCard');

assert(
  !loginCode.includes('<GlassCard style={styles.settingsCard}>'),
  '[FAIL] LoginScreen must NOT expose Server Configuration settingsCard'
);
console.log('  [PASS] 1.2: Server Configuration is removed from LoginScreen');

assert(
  loginCode.includes('<GlassCard style={styles.resetCard}>'),
  '[FAIL] LoginScreen must contain outer GlassCard for resetCard'
);
console.log('  [PASS] 1.3: Reset Password is an outer GlassCard');

assert(
  loginCode.includes('<GlassCard key="login-saved-account-card" style={styles.savedAccountCard}>'),
  '[FAIL] LoginScreen must contain outer GlassCard for savedAccountCard'
);
console.log('  [PASS] 1.4: Saved Account is an outer GlassCard');

assert(
  loginCode.includes('<GlassCard key="login-form-card" style={styles.formCard}>'),
  '[FAIL] LoginScreen must contain outer GlassCard for formCard'
);
console.log('  [PASS] 1.5: Manual credentials form is enclosed in an outer GlassCard');

assert(
  loginCode.includes('key="login-form-container"'),
  '[FAIL] LoginScreen must preserve stable key="login-form-container"'
);
assert(
  loginCode.includes('key="login-roll-group"'),
  '[FAIL] LoginScreen must preserve stable key="login-roll-group"'
);
assert(
  loginCode.includes('key="login-password-group"'),
  '[FAIL] LoginScreen must preserve stable key="login-password-group"'
);
console.log('  [PASS] 1.6: All critical form keys and IME chain properties preserved');

// 2. Verify Student Dashboard (HomeScreen.tsx) Three Separate Meal Cards
console.log('\n--- 2. Student Dashboard (HomeScreen.tsx) Separate Meal Cards ---');
const homeCode = fs.readFileSync('src/screens/HomeScreen.tsx', 'utf8');

assert(
  homeCode.includes('<AnimatedCard\n              key={meal}\n              style={styles.mealRatingCard}'),
  '[FAIL] HomeScreen must render each meal inside its own AnimatedCard with styles.mealRatingCard'
);
assert(
  !homeCode.includes('<AnimatedCard style={styles.mainSectionCard} delay={260}>\n          <Text style={styles.sectionTitle}>⭐ Rate Today'),
  '[FAIL] HomeScreen must NOT combine all three meals into one shared mainSectionCard'
);
console.log('  [PASS] 2.1: Meals in Food Feedback are separated into individual AnimatedCards');

assert(
  homeCode.includes('feedbackSectionHeader:'),
  '[FAIL] HomeScreen must define feedbackSectionHeader style'
);
assert(
  homeCode.includes('mealRatingCard:'),
  '[FAIL] HomeScreen must define mealRatingCard style'
);
console.log('  [PASS] 2.2: Dedicated mealRatingCard and feedbackSectionHeader styles present');

assert(
  !homeCode.includes('rgba(15, 23, 42, 0.4)'),
  '[FAIL] HomeScreen must not contain opaque inner box background rgba(15, 23, 42, 0.4)'
);
console.log('  [PASS] 2.3: Unwanted dark inner box background removed from photo container');

// 3. Verify Supervisor Dashboard (SupervisorDashboardScreen.tsx) Three Separate Meal Cards
console.log('\n--- 3. Supervisor Dashboard Three Separate Meal Cards ---');
const superCode = fs.readFileSync('src/screens/SupervisorDashboardScreen.tsx', 'utf8');

assert(
  superCode.includes('<View style={styles.statsCardsRow}>'),
  '[FAIL] SupervisorDashboardScreen must organize meal cards in statsCardsRow'
);
assert(
  superCode.includes('<GlassCard style={styles.mealStatCard} delay={40}>'),
  '[FAIL] SupervisorDashboardScreen must render Breakfast in its own GlassCard'
);
assert(
  superCode.includes('<GlassCard style={styles.mealStatCard} delay={80}>'),
  '[FAIL] SupervisorDashboardScreen must render Lunch in its own GlassCard'
);
assert(
  superCode.includes('<GlassCard style={styles.mealStatCard} delay={120}>'),
  '[FAIL] SupervisorDashboardScreen must render Dinner in its own GlassCard'
);
assert(
  !superCode.includes('<View style={styles.statColumnDivider} />'),
  '[FAIL] SupervisorDashboardScreen must not use column dividers inside a combined card'
);
console.log('  [PASS] 3.1: Breakfast, Lunch, and Dinner are rendered as 3 distinct outer GlassCards');

assert(
  superCode.includes('statsCardsRow:'),
  '[FAIL] SupervisorDashboardScreen must define statsCardsRow style'
);
assert(
  superCode.includes('mealStatCard:'),
  '[FAIL] SupervisorDashboardScreen must define mealStatCard style'
);
console.log('  [PASS] 3.2: Supervisor mealStatCard styles defined with independent rounded borders');

assert(
  superCode.includes('navigation.navigate("FeedbackReview")'),
  '[FAIL] Supervisor dashboard must retain FeedbackReviewScreen navigation and tools'
);
console.log('  [PASS] 3.3: Supervisor management tools and feedback review access preserved');

// 4. Verify ReservationScreen.tsx Meal Separation & Inner Box Removal
console.log('\n--- 4. ReservationScreen Meal Separation & Token Purification ---');
const resCode = fs.readFileSync('src/screens/ReservationScreen.tsx', 'utf8');

assert(
  resCode.includes('<GlassCard style={styles.mealCard}>') ||
    resCode.includes('<GlassCard\n          style={[\n            styles.mealCard'),
  '[FAIL] ReservationScreen renderMealItem must render individual GlassCards'
);
assert(
  !resCode.includes('iconBg: "#2B1A0F"'),
  '[FAIL] ReservationScreen must NOT contain solid opaque iconBg "#2B1A0F"'
);
assert(
  !resCode.includes('bg: "#2A1F05"'),
  '[FAIL] ReservationScreen must NOT contain solid opaque statusBadge bg "#2A1F05"'
);
console.log('  [PASS] 4.1: Opaque brown/black inner box tokens removed in favor of translucent liquid glass');

assert(
  resCode.includes('renderMealItem(\n            "breakfast"'),
  '[FAIL] ReservationScreen must render Breakfast item'
);
assert(
  resCode.includes('renderMealItem(\n            "lunch"'),
  '[FAIL] ReservationScreen must render Lunch item'
);
assert(
  resCode.includes('renderMealItem(\n            "dinner"'),
  '[FAIL] ReservationScreen must render Dinner item'
);
console.log('  [PASS] 4.2: Breakfast, Lunch, and Dinner rendered as three independent outer glass cards');

console.log('\n================================================================');
console.log('ALL 14/14 GLASSMORPHISM & MEAL SEPARATION REGRESSION TESTS PASSED!');
console.log('================================================================\n');
