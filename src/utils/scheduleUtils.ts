/**
 * Schedule & Timing Utilities for SMART MESS
 * Formats meal reservation windows and calculates dynamic open/closed status.
 */

export interface MealWindowInfo {
  open_time?: string;
  close_time?: string;
  open_date?: string;
  close_date?: string;
  openTime?: string;
  closeTime?: string;
  openDate?: string;
  closeDate?: string;
  open?: boolean;
  status?: string;
  enabled?: boolean;
}

/**
 * Converts HH:mm (24-hour) string to h:mm A (12-hour) format.
 * Example: "11:00" -> "11:00 AM", "13:00" -> "1:00 PM", "06:30" -> "6:30 AM"
 */
export const formatTime12Hour = (time24?: string | null): string => {
  if (!time24 || typeof time24 !== 'string') return '';
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1].padStart(2, '0');
  if (isNaN(hours)) return time24;

  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 should be 12
  return `${hours}:${minutes} ${ampm}`;
};

/**
 * Generates human-friendly schedule display string.
 * Example: "Opens same day 11:00 AM – 1:00 PM"
 */
export const formatWindowSchedule = (
  window?: MealWindowInfo | null,
  targetDate?: string,
  mealType?: 'breakfast' | 'lunch' | 'snacks' | 'dinner'
): string => {
  const openTime = window?.openTime || window?.open_time;
  const closeTime = window?.closeTime || window?.close_time;
  const openDate = window?.openDate || window?.open_date;

  if (!openTime || !closeTime) {
    if (mealType === 'breakfast') return 'Opens previous day 6:00 PM – 10:00 PM';
    if (mealType === 'lunch') return 'Opens same day 10:30 AM – 1:00 PM';
    if (mealType === 'snacks') return 'Opens same day 1:00 PM – 3:00 PM';
    if (mealType === 'dinner') return 'Opens same day 5:00 PM – 8:00 PM';
    return 'Schedule not set';
  }

  const open12 = formatTime12Hour(openTime);
  const close12 = formatTime12Hour(closeTime);

  let prefix = 'Opens same day ';
  if (openDate && targetDate && openDate < targetDate) {
    prefix = 'Opens previous day ';
  } else if (mealType === 'breakfast' && parseInt(openTime.slice(0, 2), 10) >= 16) {
    prefix = 'Opens previous day ';
  }

  return `${prefix}${open12} – ${close12}`;
};

/**
 * Formats a short window range string.
 * Example: "11:00 AM – 1:00 PM"
 */
export const formatWindowRange = (openTime?: string, closeTime?: string): string => {
  if (!openTime || !closeTime) return '';
  return `${formatTime12Hour(openTime)} – ${formatTime12Hour(closeTime)}`;
};

/**
 * Formats cutoff time display.
 * Example: "1:00 PM" or "10:00 PM (prev day)"
 */
export const formatCutoffDisplay = (
  window?: MealWindowInfo | null,
  targetDate?: string
): string => {
  const closeTime = window?.closeTime || window?.close_time;
  const openDate = window?.openDate || window?.open_date;
  if (!closeTime) return '';

  const formatted = formatTime12Hour(closeTime);
  if (openDate && targetDate && openDate < targetDate) {
    return `${formatted} (prev day)`;
  }
  return formatted;
};
