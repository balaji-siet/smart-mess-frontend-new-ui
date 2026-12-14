import { getTodayDateString } from './dateUtils';

function parseSingleValue(val: any): number | null {
  if (val === null || val === undefined || val === "") {
    return null;
  }
  // Reject non-numeric types: booleans, arrays, objects
  if (typeof val === "boolean" || Array.isArray(val) || (typeof val === "object" && val !== null)) {
    return null;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    // Strictly whole number string: optional leading sign only if non-negative integer (rejects "1.5", "-1", "abc")
    if (trimmed === "" || !/^\d+(\.0+)?$/.test(trimmed)) {
      return null;
    }
  }
  const num = typeof val === "number" ? val : Number(val);
  // Strictly non-negative, finite integers only. Do not silently floor fractional counts!
  if (!Number.isFinite(num) || num < 0 || !Number.isInteger(num)) {
    return null;
  }
  return num;
}

/**
 * Safe reservation and attendance count parser.
 * - Genuine numeric zero (0 or "0") returns 0.
 * - Valid whole-number numeric strings ("2", "42") parse cleanly to integers.
 * - Missing (undefined), null, empty, negative, non-finite, boolean, object, array,
 *   and fractional values (1.5, "1.5") return null. Does NOT silently floor fractional counts.
 * - Falls back to valid fallback value if primary is missing or invalid.
 */
export function parseMealCount(primary: any, fallback?: any): number | null {
  const parsedPrimary = parseSingleValue(primary);
  if (parsedPrimary !== null) {
    return parsedPrimary;
  }
  if (fallback !== undefined && fallback !== null) {
    return parseSingleValue(fallback);
  }
  return null;
}

export interface DailyTotalResult {
  total: number | null; // Exact confirmed total when all 3 counts are valid numbers; null otherwise
  partialTotal: number | null; // Sum of available counts when at least 1 count is available; null otherwise
  isComplete: boolean; // true only when breakfast, lunch, and dinner are all valid numbers
  isPartial: boolean; // true when 1 or 2 counts are available but not all 3
  status: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE';
  availableCount: number; // 0, 1, 2, or 3
}

/**
 * Calculate the daily meal reservation or attendance total.
 * - If all three meal counts are required to calculate an exact daily total,
 *   returns total: null whenever any required count is missing or invalid.
 * - Clearly marks partial totals so incomplete data is never presented as confirmed total.
 */
export function calculateDailyTotal(
  breakfast: number | null,
  lunch: number | null,
  dinnerOrSnacks: number | null,
  dinner?: number | null
): DailyTotalResult {
  const isFourMeals = dinner !== undefined;
  const counts = isFourMeals
    ? [breakfast, lunch, dinnerOrSnacks, dinner]
    : [breakfast, lunch, dinnerOrSnacks];
  const requiredCount = isFourMeals ? 4 : 3;

  const validNumbers = counts.filter((c): c is number => typeof c === 'number' && Number.isFinite(c) && c >= 0 && Number.isInteger(c));

  if (validNumbers.length === requiredCount) {
    const sum = validNumbers.reduce((acc, v) => acc + v, 0);
    return {
      total: sum,
      partialTotal: sum,
      isComplete: true,
      isPartial: false,
      status: 'COMPLETE',
      availableCount: requiredCount
    };
  }

  if (validNumbers.length > 0) {
    const sum = validNumbers.reduce((acc, v) => acc + v, 0);
    return {
      total: null,
      partialTotal: sum,
      isComplete: false,
      isPartial: true,
      status: 'PARTIAL',
      availableCount: validNumbers.length
    };
  }

  return {
    total: null,
    partialTotal: null,
    isComplete: false,
    isPartial: false,
    status: 'UNAVAILABLE',
    availableCount: 0
  };
}

export interface GaugeState {
  displayValue: string;
  scoreText: string;
  ratio: number;
}

/**
 * Compute the gauge display state and utilization score.
 * Distinguishes loading, unavailable/incomplete data, confirmed zero, and positive totals.
 * Never displays UNDERUTILIZED solely because the API failed or data is missing.
 */
export function computeGaugeState(
  dailyTotal: DailyTotalResult,
  loading: boolean,
  maxTarget: number
): GaugeState {
  if (loading) {
    return {
      displayValue: "...",
      scoreText: "CONNECTING...",
      ratio: 0
    };
  }

  if (dailyTotal.status === 'UNAVAILABLE') {
    return {
      displayValue: "—",
      scoreText: "DATA PENDING",
      ratio: 0
    };
  }

  if (dailyTotal.status === 'PARTIAL') {
    return {
      displayValue: `${dailyTotal.partialTotal} (Partial)`,
      scoreText: "PARTIAL DATA",
      ratio: maxTarget > 0 && dailyTotal.partialTotal !== null ? Math.min(1, dailyTotal.partialTotal / maxTarget) : 0
    };
  }

  // COMPLETE status
  const total = dailyTotal.total!;
  const scoreText = total === 0
    ? "UNDERUTILIZED"
    : (maxTarget > 0 && total >= maxTarget ? "OPTIMAL" : "ACTIVE");
  const ratio = maxTarget > 0 ? Math.min(1, Math.max(0, total / maxTarget)) : 0;

  return {
    displayValue: String(total),
    scoreText,
    ratio
  };
}

/**
 * Calculate the exact inclusive date range for dashboard history filters.
 * - "Today": 1 calendar date (start = end = today).
 * - "Last 7 days": 7 calendar dates inclusive (start = today - 6 days, end = today).
 * - "Last month": 30 calendar dates inclusive rolling window (start = today - 29 days, end = today).
 * Avoids off-by-one errors with inclusive backend query parameters ($gte: start, $lte: end).
 */
export function getDateRangeForFilter(
  filter: "Today" | "Last 7 days" | "Last month",
  referenceDate: Date = new Date()
): { start: string; end: string; daysCount: number } {
  const end = getTodayDateString(referenceDate);

  if (filter === "Today") {
    return { start: end, end, daysCount: 1 };
  }

  const daysToSubtract = filter === "Last 7 days" ? 6 : 29;
  const targetDaysCount = filter === "Last 7 days" ? 7 : 30;

  const past = new Date(referenceDate.getTime() - daysToSubtract * 24 * 60 * 60 * 1000);
  const start = getTodayDateString(past);

  return { start, end, daysCount: targetDaysCount };
}

export type HistoryChartState = 'LOADING' | 'OFFLINE' | 'ERROR' | 'EMPTY' | 'SUCCESS';

/**
 * Pure helper to classify history chart UI state into distinct, honest modes.
 * Ensures offline, error, loading, and empty-with-zero-records never collide.
 */
export function classifyHistoryState(options: {
  loading: boolean;
  isOffline: boolean;
  error: string | null;
  data: any[] | null;
}): HistoryChartState {
  if (options.loading) return 'LOADING';
  if (options.isOffline) return 'OFFLINE';
  if (options.error) return 'ERROR';
  if (!Array.isArray(options.data) || options.data.length === 0) return 'EMPTY';
  return 'SUCCESS';
}

export type ChartBarType = 'UNAVAILABLE_HOLLOW' | 'CONFIRMED_ZERO_BASELINE' | 'POSITIVE_SOLID';

/**
 * Pure helper to classify individual history bar appearance.
 * Distinguishes confirmed 0 from missing/null without creating misleading 4px bars.
 */
export interface HistoryValidationResult {
  isValid: boolean;
  data: any[];
  error: string | null;
}

/**
 * Validates raw history API response data.
 * Rejects non-arrays, error objects, null, undefined, or arrays containing malformed items.
 */
export function validateHistoryResponse(raw: any): HistoryValidationResult {
  if (raw === null || raw === undefined) {
    return { isValid: false, data: [], error: "Missing attendance history data" };
  }
  if (!Array.isArray(raw)) {
    if (typeof raw === "object" && typeof raw.error === "string") {
      return { isValid: false, data: [], error: raw.error };
    }
    return { isValid: false, data: [], error: "Malformed attendance history response" };
  }
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object" || typeof item.date !== "string") {
      return { isValid: false, data: [], error: "Malformed attendance record structure" };
    }
  }
  return { isValid: true, data: raw, error: null };
}

export interface HistoryFreshnessCheck {
  requestId: number;
  latestRequestId: number;
  requestRange: { start: string; end: string };
  activeRange: { start: string; end: string };
}

/**
 * Validates whether an incoming history response or state transition is fresh.
 * Must belong to the exact active request ID and the currently active date range.
 */
export function isFreshHistoryRequest(check: HistoryFreshnessCheck): boolean {
  if (check.requestId !== check.latestRequestId) {
    return false;
  }
  if (
    check.requestRange.start !== check.activeRange.start ||
    check.requestRange.end !== check.activeRange.end
  ) {
    return false;
  }
  return true;
}

/**
 * Pure helper to classify individual history bar appearance.
 * Distinguishes confirmed 0 from missing/null without creating misleading 4px bars.
 * Safely handles invalid numbers: negative counts, fractional values, NaN, and Infinity.
 */
export function classifyChartBar(count: number | null | undefined): ChartBarType {
  if (count === null || count === undefined) return "UNAVAILABLE_HOLLOW";
  if (
    typeof count !== "number" ||
    !Number.isFinite(count) ||
    count < 0 ||
    !Number.isInteger(count)
  ) {
    return "UNAVAILABLE_HOLLOW";
  }
  if (count === 0) return "CONFIRMED_ZERO_BASELINE";
  return "POSITIVE_SOLID";
}

/**
 * Request ID freshness guard to drop out-of-order asynchronous responses.
 */
export function isLatestRequest(requestId: number, latestRequestId: number): boolean {
  return requestId === latestRequestId;
}

export type ComplaintStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';

export interface FeedbackItem {
  id: string;
  rating: number;
  comments: string;
  photo_url: string;
  meal_type: string;
  created_at: string;
  name: string;
  roll_number: string;
  hostel_block?: string;
  department?: string;
  status: ComplaintStatus;
  resolution_remark?: string;
  resolved_at?: string;
  resolved_by?: { supervisor_id?: string; name?: string } | string;
  status_history?: any[];
}

/**
 * Resolves a feedback photo URL:
 * - If already absolute (http://, https://, or data:), returns as is without corruption.
 * - If relative (e.g. /uploads/feedback/xyz.jpg), prepends backend origin derived from apiUrl.
 * - If missing, null, or whitespace, returns null.
 */
export function resolvePhotoUrl(photoUrl?: string | null, apiUrl?: string): string | null {
  if (!photoUrl || typeof photoUrl !== "string") return null;
  const trimmed = photoUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  const origin = (apiUrl || "").replace(/\/api\/?$/, "").replace(/\/+$/, "");
  if (!origin) return trimmed;
  return trimmed.startsWith("/") ? `${origin}${trimmed}` : `${origin}/${trimmed}`;
}

/**
 * Validates and sanitizes feedback response from GET /api/feedback.
 * Prevents crashes on malformed data, non-arrays, or missing fields.
 */
export function validateFeedbackResponse(data: any): { isValid: boolean; items: FeedbackItem[]; error?: string } {
  if (!data) {
    return { isValid: false, items: [], error: "No feedback data returned from server" };
  }
  if (!Array.isArray(data)) {
    if (typeof data === "object" && typeof data.error === "string") {
      return { isValid: false, items: [], error: data.error };
    }
    return { isValid: false, items: [], error: "Malformed feedback response" };
  }
  const sanitized: FeedbackItem[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const ratingNum = typeof item.rating === "number" ? item.rating : parseInt(String(item.rating || 0), 10);
    const validStatuses: ComplaintStatus[] = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
    const rawStatus = typeof item.status === 'string' ? item.status.toUpperCase().trim() : '';
    const status: ComplaintStatus = validStatuses.includes(rawStatus as ComplaintStatus)
      ? (rawStatus as ComplaintStatus)
      : 'PENDING';

    sanitized.push({
      id: String(item.id || item._id || Math.random().toString()),
      rating: Math.max(1, Math.min(5, isNaN(ratingNum) ? 0 : ratingNum)),
      comments: typeof item.comments === "string" ? item.comments.trim() : "",
      photo_url: typeof item.photo_url === "string" ? item.photo_url.trim() : "",
      meal_type: typeof item.meal_type === "string" ? item.meal_type.toLowerCase().trim() : "general",
      created_at: typeof item.created_at === "string" ? item.created_at : (typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString()),
      name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : (typeof item.student_name === "string" && item.student_name.trim() ? item.student_name.trim() : "Student"),
      roll_number: typeof item.roll_number === "string" && item.roll_number.trim() ? item.roll_number.trim().toUpperCase() : "N/A",
      hostel_block: typeof item.hostel_block === "string" ? item.hostel_block.trim() : undefined,
      department: typeof item.department === "string" ? item.department.trim() : undefined,
      status,
      resolution_remark: typeof item.resolution_remark === "string" ? item.resolution_remark.trim() : "",
      resolved_at: typeof item.resolved_at === "string" ? item.resolved_at : (item.resolved_at ? String(item.resolved_at) : undefined),
      resolved_by: item.resolved_by,
      status_history: Array.isArray(item.status_history) ? item.status_history : undefined
    });
  }
  return { isValid: true, items: sanitized };
}
