/**
 * Date and Timestamp Utilities for SMART MESS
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

export const getTodayDateString = (date: Date = new Date()): string => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

export const getTomorrowDateString = (date: Date = new Date()): string => {
  return getTodayDateString(new Date(date.getTime() + 24 * 60 * 60 * 1000));
};
