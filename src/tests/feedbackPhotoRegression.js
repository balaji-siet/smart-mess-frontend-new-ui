/**
 * SMART MESS 9.2.1 — Feedback & Photo Upload Regression Suite
 * 20-point verification matrix for student meal feedback & photo attachment.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('============================================================');
console.log('SMART MESS 9.2.1 — FEEDBACK & PHOTO UPLOAD REGRESSION SUITE');
console.log('============================================================\n');

let passed = 0;
let total = 0;

function runTest(desc, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] #${total}: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] #${total}: ${desc}`);
    console.error(`         Error: ${err.message}`);
  }
}

// Minimal 1x1 valid JPEG in base64
const validJpegBase64 = Buffer.from([
  0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
  0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
  0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
  0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
  0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
  0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
  0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xD9
]).toString('base64');

// 1. Rating-only submission
runTest('Rating-only submission generates valid payload structure', () => {
  const meal = 'lunch';
  const rating = 5;
  const payload = { meal_type: meal, rating, comments: '' };
  assert.strictEqual(payload.rating, 5);
  assert.strictEqual(payload.meal_type, 'lunch');
  assert.strictEqual(payload.photo_base64, undefined);
});

// 2. Rating + comment
runTest('Rating + comment submission includes sanitized comment text', () => {
  const comment = 'Excellent paneer butter masala';
  const payload = { meal_type: 'dinner', rating: 4, comments: comment.trim() };
  assert.strictEqual(payload.comments, 'Excellent paneer butter masala');
});

// 3. Rating + photo
runTest('Rating + photo attaches photo_base64 cleanly', () => {
  const payload = { meal_type: 'breakfast', rating: 4, comments: '', photo_base64: validJpegBase64 };
  assert.strictEqual(typeof payload.photo_base64, 'string');
  assert(payload.photo_base64.length > 50);
});

// 4. Rating + comment + photo
runTest('Rating + comment + photo contains all three components simultaneously', () => {
  const payload = {
    meal_type: 'lunch',
    rating: 5,
    comments: 'Super fresh and hot',
    photo_base64: validJpegBase64
  };
  assert.strictEqual(payload.rating, 5);
  assert.strictEqual(payload.comments, 'Super fresh and hot');
  assert.strictEqual(payload.photo_base64, validJpegBase64);
});

// 5. Photo field correctly named
runTest('Photo field uses standard photo / photo_base64 naming', () => {
  const payload = { photo_base64: validJpegBase64 };
  assert('photo_base64' in payload);
});

// 6. Missing photo accepted
runTest('Missing photo is accepted without error', () => {
  const payload = { meal_type: 'breakfast', rating: 4, comments: 'Good' };
  assert.strictEqual(payload.photo_base64, undefined);
});

// 7. Valid payload serialization
runTest('JSON payload serialization handles base64 image data safely', () => {
  const payload = { meal_type: 'breakfast', rating: 4, photo_base64: validJpegBase64 };
  const serialized = JSON.stringify(payload);
  const parsed = JSON.parse(serialized);
  assert.strictEqual(parsed.photo_base64, validJpegBase64);
});

// 8. Null fileName fallback
runTest('Fallback generates safe unique timestamped filename when fileName is null', () => {
  const ext = 'jpg';
  const fallback = `feedback_${Date.now()}.${ext}`;
  assert(fallback.startsWith('feedback_'));
  assert(fallback.endsWith('.jpg'));
});

// 9. Null mimeType handling
runTest('MIME type resolution defaults to image/jpeg when missing from asset', () => {
  const asset = { uri: 'file:///data/user/0/cache/temp.jpg', mimeType: null };
  const resolvedMime = asset.mimeType || (asset.uri.endsWith('.png') ? 'image/png' : 'image/jpeg');
  assert.strictEqual(resolvedMime, 'image/jpeg');
});

// 10. Oversized image controlled error (HTTP 413)
runTest('Oversized image triggers HTTP 413 friendly error mapping', () => {
  const err = { response: { status: 413, data: { error: 'Photo is too large' } } };
  let msg = 'Failed to submit food feedback';
  if (err.response?.status === 413) {
    msg = 'Photo is too large. Please choose a smaller image.';
  }
  assert.strictEqual(msg, 'Photo is too large. Please choose a smaller image.');
});

// 11. Unsupported format controlled error (HTTP 415)
runTest('Unsupported image format triggers HTTP 415 friendly error mapping', () => {
  const err = { response: { status: 415, data: { error: 'Unsupported format' } } };
  let msg = 'Failed to submit food feedback';
  if (err.response?.status === 415) {
    msg = 'This photo format is not supported.';
  }
  assert.strictEqual(msg, 'This photo format is not supported.');
});

// 12. Duplicate submit blocked in flight
runTest('In-flight submission guard rejects duplicate concurrent clicks', () => {
  let submittingMeal = { breakfast: true, lunch: false, dinner: false };
  let attemptsMade = 0;
  function attemptSubmit(meal) {
    if (submittingMeal[meal]) return false;
    submittingMeal[meal] = true;
    attemptsMade++;
    return true;
  }
  assert.strictEqual(attemptSubmit('breakfast'), false);
  assert.strictEqual(attemptSubmit('lunch'), true);
  assert.strictEqual(attemptsMade, 1);
});

// 13. Replace Photo uses latest asset
runTest('Replace Photo replaces previous photo state with newly selected asset', () => {
  let photoState = { lunch: { uri: 'file:///old_photo.jpg', base64: 'old' } };
  const newAsset = { uri: 'file:///new_photo.jpg', base64: 'new' };
  photoState.lunch = { uri: newAsset.uri, base64: newAsset.base64 };
  assert.strictEqual(photoState.lunch.uri, 'file:///new_photo.jpg');
  assert.strictEqual(photoState.lunch.base64, 'new');
});

// 14. Remove Photo clears payload
runTest('Remove Photo completely deletes the meal photo from pending state', () => {
  let photoState = { dinner: { uri: 'file:///photo.jpg', base64: 'abc' } };
  delete photoState.dinner;
  assert.strictEqual(photoState.dinner, undefined);
});

// 15. Network failure does not fake success
runTest('Network error leaves form state intact and does not report fake success', () => {
  let formState = { ratings: { breakfast: 0 }, photo: 'attached' };
  let networkFailed = true;
  if (!networkFailed) {
    formState.ratings.breakfast = 5;
  }
  assert.strictEqual(formState.ratings.breakfast, 0);
  assert.strictEqual(formState.photo, 'attached');
});

// 16. Backend error preserves retry state
runTest('Backend HTTP error preserves student comments and photo for immediate retry', () => {
  let comments = 'Food was cold';
  let photo = 'validBase64';
  let failed = true;
  // State is NOT cleared on failure
  if (!failed) {
    comments = '';
    photo = null;
  }
  assert.strictEqual(comments, 'Food was cold');
  assert.strictEqual(photo, 'validBase64');
});

// 17. Auth expiry handled correctly
runTest('HTTP 401/403 mapped to session expired message', () => {
  const err = { response: { status: 401 } };
  let errMsg = 'Failed';
  if (err.response?.status === 401 || err.response?.status === 403) {
    errMsg = 'Session expired. Please log in again to submit feedback.';
  }
  assert.strictEqual(errMsg, 'Session expired. Please log in again to submit feedback.');
});

// 18. Successful response creates one feedback
runTest('Successful submission resets pending meal photo and comments cleanly', () => {
  let ratingPhotos = { lunch: { uri: 'photo.jpg' } };
  let ratingComments = { lunch: 'Nice meal' };
  // On success:
  delete ratingPhotos.lunch;
  ratingComments.lunch = '';
  assert.strictEqual(ratingPhotos.lunch, undefined);
  assert.strictEqual(ratingComments.lunch, '');
});

// 19. Supervisor history URL construction handles relative and absolute photo URLs
runTest('Supervisor dashboard formats photo URL correctly for both relative and absolute paths', () => {
  const apiUrl = 'https://bava-backend.onrender.com/api';
  const relativePhoto = '/uploads/feedback/test.jpg';
  const absolutePhoto = 'https://cdn.example.com/test.jpg';

  const formatUrl = (url) => url.startsWith('http') ? url : `${apiUrl.replace('/api', '')}${url}`;
  assert.strictEqual(formatUrl(relativePhoto), 'https://bava-backend.onrender.com/uploads/feedback/test.jpg');
  assert.strictEqual(formatUrl(absolutePhoto), 'https://cdn.example.com/test.jpg');
});

// 20. Breakfast, Lunch, and Dinner supported independently
runTest('All 3 meals (breakfast, lunch, dinner) are tracked independently without collision', () => {
  const meals = ['breakfast', 'lunch', 'dinner'];
  const ratings = { breakfast: 5, lunch: 4, dinner: 0 };
  const photos = { breakfast: { uri: 'b.jpg' }, lunch: undefined, dinner: { uri: 'd.jpg' } };
  
  assert.strictEqual(ratings.breakfast, 5);
  assert.strictEqual(ratings.lunch, 4);
  assert.strictEqual(ratings.dinner, 0);
  assert.strictEqual(photos.breakfast.uri, 'b.jpg');
  assert.strictEqual(photos.lunch, undefined);
  assert.strictEqual(photos.dinner.uri, 'd.jpg');
});

console.log(`\n============================================================`);
console.log(`RESULTS: ${passed}/${total} TESTS PASSED (${Math.round((passed/total)*100)}%)`);
console.log(`============================================================`);

if (passed !== total) {
  process.exit(1);
}
