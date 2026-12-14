/**
 * Date and Timestamp Utilities for SMART MESS
 * Canonical Formats:
 * - API / DB Date: YYYY-MM-DD (e.g. "2026-09-15")
 * - API / DB Time: HH:mm 24-hour (e.g. "07:30", "19:30", "00:00", "12:00")
 * - Display Date: DD/MM/YYYY (e.g. "15/09/2026")
 * - Display Time: hh:mm AM/PM 12-hour (e.g. "07:30 AM", "07:30 PM", "12:00 AM", "12:00 PM")
 */

export const formatSyncTimestamp = (isoDateString?: string | null): string => {
  if (!isoDateString) return 'Never';
  try {
    const d = new Date(isoDateString);
    if (isNaN(d.getTime())) return 'Recently';

    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12

    return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
  } catch (e) {
    return 'Recently';
  }
};

/**
 * Get current date string in Asia/Kolkata timezone in canonical YYYY-MM-DD format
 */
export const getTodayDateString = (date: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch (e) {
    // Fallback if Intl formatToParts is unavailable
  }
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffset);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Get tomorrow's date string in Asia/Kolkata timezone in canonical YYYY-MM-DD format
 */
export const getTomorrowDateString = (date: Date = new Date()): string => {
  return getTodayDateString(new Date(date.getTime() + 24 * 60 * 60 * 1000));
};

/**
 * Get current time string in Asia/Kolkata timezone in canonical HH:mm (24-hour) format
 */
export const getIndiaTimeString = (date: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    if (map.hour && map.minute) {
      let h = map.hour === '24' ? '00' : map.hour.padStart(2, '0');
      return `${h}:${map.minute.padStart(2, '0')}`;
    }
  } catch (e) {
    // Fallback
  }
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffset);
  const h = String(istDate.getUTCHours()).padStart(2, '0');
  const min = String(istDate.getUTCMinutes()).padStart(2, '0');
  return `${h}:${min}`;
};

/**
 * Convert 24-hour time "HH:mm" (or Date or existing 12-hour) to user-facing "hh:mm AM/PM"
 */
export const formatDisplayTime = (timeVal?: string | Date | null): string => {
  if (!timeVal) return '';

  if (timeVal instanceof Date) {
    if (isNaN(timeVal.getTime())) return '';
    let hours = timeVal.getHours();
    const minutes = String(timeVal.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 becomes 12
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }

  const str = String(timeVal).trim();
  // Already in "hh:mm AM/PM" or "h:mm AM/PM"
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const ampm = ampmMatch[3].toUpperCase();
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }

  // In 24-hour format "HH:mm"
  const match24 = str.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    let hours = parseInt(match24[1], 10);
    const minutes = match24[2];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 becomes 12
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }

  return str;
};

/**
 * Get current time string in Asia/Kolkata timezone in display format (e.g. "10:22 AM")
 */
export const getIndiaDisplayTimeString = (date: Date = new Date()): string => {
  return formatDisplayTime(getIndiaTimeString(date));
};

/**
 * Convert canonical YYYY-MM-DD or Date to user-facing DD/MM/YYYY
 */
export const formatDisplayDate = (dateVal?: string | Date | null): string => {
  if (!dateVal) return '';
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return '';
    const day = String(dateVal.getDate()).padStart(2, '0');
    const month = String(dateVal.getMonth() + 1).padStart(2, '0');
    const year = dateVal.getFullYear();
    return `${day}/${month}/${year}`;
  }

  const str = String(dateVal).trim();
  // If YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  // If already DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    return str;
  }
  return str;
};

/**
 * Convert Date or user-facing DD/MM/YYYY string to canonical YYYY-MM-DD
 */
export const parseDateToCanonical = (dateVal?: string | Date | null): string => {
  if (!dateVal) return getTodayDateString();
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return getTodayDateString();
    return getTodayDateString(dateVal);
  }

  const str = String(dateVal).trim();
  // If already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  // If DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/');
    return `${y}-${m}-${d}`;
  }
  return str;
};

/**
 * Parse string date (YYYY-MM-DD or DD/MM/YYYY) to Date object safely without UTC day-shifts
 */
export const dateStringToDate = (dateVal?: string | Date | null): Date => {
  if (!dateVal) return new Date();
  if (dateVal instanceof Date) return isNaN(dateVal.getTime()) ? new Date() : dateVal;

  const canonical = parseDateToCanonical(dateVal);
  if (/^\d{4}-\d{2}-\d{2}$/.test(canonical)) {
    const [y, m, d] = canonical.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  return new Date();
};

/**
 * Convert 12-hour "hh:mm AM/PM" or Date to canonical backend 24-hour "HH:mm"
 */
export const parseTimeToCanonical = (timeVal?: string | Date | null): string => {
  if (!timeVal) return '00:00';

  if (timeVal instanceof Date) {
    if (isNaN(timeVal.getTime())) return '00:00';
    const hours = String(timeVal.getHours()).padStart(2, '0');
    const minutes = String(timeVal.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  const str = String(timeVal).trim();

  // If in "hh:mm AM/PM"
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const ampm = ampmMatch[3].toUpperCase();

    if (ampm === 'AM') {
      if (hours === 12) hours = 0;
    } else if (ampm === 'PM') {
      if (hours !== 12) hours += 12;
    }
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }

  // If already 24-hour "HH:mm"
  const match24 = str.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = String(parseInt(match24[1], 10)).padStart(2, '0');
    const minutes = match24[2];
    return `${hours}:${minutes}`;
  }

  return str;
};

/**
 * Convert time string (24h or 12h) to Date object
 */
export const timeStringToDate = (timeStr?: string | Date | null, baseDate: Date = new Date()): Date => {
  const d = new Date(baseDate.getTime());
  if (!timeStr) return d;
  if (timeStr instanceof Date) return isNaN(timeStr.getTime()) ? d : timeStr;

  const canonical = parseTimeToCanonical(timeStr);
  const parts = canonical.split(':').map(Number);
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    d.setHours(parts[0], parts[1], 0, 0);
  }
  return d;
};

/**
 * Validate that startDate is on or before endDate
 */
export const isDateRangeValid = (startDateStr: string, endDateStr: string): boolean => {
  const start = parseDateToCanonical(startDateStr);
  const end = parseDateToCanonical(endDateStr);
  return start <= end;
};
